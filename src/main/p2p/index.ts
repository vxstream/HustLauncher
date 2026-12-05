import { Server, Socket, connect, createServer } from 'net'

// Frame layout inside a binary websocket message (after the worker's peer prefix):
//   [connId u16][type u8][payload]   type: 0 = open, 1 = data, 2 = close
const T_OPEN = 0
const T_DATA = 1
const T_CLOSE = 2

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function newRoomCode(): string {
  let s = ''
  for (let i = 0; i < 8; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)]
  return s
}

function frame(connId: number, type: number, payload?: Uint8Array, prefix?: number): Uint8Array<ArrayBuffer> {
  const off = prefix === undefined ? 0 : 2
  const len = payload?.length || 0
  const out = new Uint8Array(off + 3 + len)
  if (prefix !== undefined) {
    out[0] = prefix >> 8
    out[1] = prefix & 255
  }
  out[off] = connId >> 8
  out[off + 1] = connId & 255
  out[off + 2] = type
  if (payload) out.set(payload, off + 3)
  return out
}

const CHUNK = 16 * 1024

/** Sends payload as <=16 KiB frames so the relay's frame limit is never hit. */
function sendData(ws: WebSocket, connId: number, d: Uint8Array, prefix?: number): void {
  if (ws.readyState !== 1) return
  for (let o = 0; o < d.length; o += CHUNK) ws.send(frame(connId, T_DATA, d.subarray(o, o + CHUNK), prefix))
}

function wsUrl(base: string, code: string, role: 'host' | 'guest'): string {
  const u = new URL(base)
  u.protocol = u.protocol === 'http:' ? 'ws:' : 'wss:'
  u.pathname = `/room/${code}`
  u.search = `?role=${role}`
  return u.toString()
}

function openWs(url: string): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url)
    ws.binaryType = 'arraybuffer'
    // the relay confirms with a text frame ("ready" for host, "welcome" for guest);
    // a close before that carries the rejection reason (no-host, room-full, room-taken)
    let opened = false
    ws.addEventListener('message', (e) => {
      if (opened || typeof e.data !== 'string') return
      opened = true
      resolve(ws)
    })
    ws.addEventListener('error', () => {
      if (!opened) reject(new Error('RELAY_UNREACHABLE'))
    })
    ws.addEventListener('close', (e) => {
      if (!opened) reject(new Error(e.reason || 'RELAY_CLOSED'))
    })
  })
}

export interface RoomState {
  role: 'host' | 'guest'
  code: string
  localPort?: number
  peers: number
}

let current: {
  state: RoomState
  ws: WebSocket
  stop: () => void
} | null = null

export const roomState = (): RoomState | null => current?.state ?? null

export function leaveRoom(): void {
  current?.stop()
  current = null
}

/** Host side: expose the LAN world listening on 127.0.0.1:lanPort to guests. */
export async function hostRoom(relay: string, lanPort: number, onChange: (s: RoomState | null) => void): Promise<RoomState> {
  leaveRoom()
  const code = newRoomCode()
  const ws = await openWs(wsUrl(relay, code, 'host'))
  const conns = new Map<string, Socket>() // `${peer}:${conn}`
  const state: RoomState = { role: 'host', code, peers: 0 }

  ws.addEventListener('message', (e) => {
    if (typeof e.data === 'string') {
      const m = JSON.parse(e.data)
      if (m.t === 'peer-join') state.peers++
      if (m.t === 'peer-leave') {
        state.peers = Math.max(0, state.peers - 1)
        for (const [k, s] of conns) if (k.startsWith(`${m.id}:`)) (s.destroy(), conns.delete(k))
      }
      onChange({ ...state })
      return
    }
    // worker passes guest frames as [peer u16][connId u16][type u8][payload]
    const b = new Uint8Array(e.data as ArrayBuffer)
    if (b.length < 5) return
    const peer = (b[0] << 8) | b[1]
    const connId = (b[2] << 8) | b[3]
    const type = b[4]
    const key = `${peer}:${connId}`
    if (type === T_OPEN) {
      const s = connect(lanPort, '127.0.0.1')
      s.setNoDelay(true)
      s.setTimeout(15000, () => s.destroy(new Error('LAN_CONNECT_TIMEOUT')))
      conns.set(key, s)
      s.on('data', (d: Buffer) => sendData(ws, connId, d, peer))
      s.on('close', () => {
        conns.delete(key)
        if (ws.readyState === 1) ws.send(frame(connId, T_CLOSE, undefined, peer))
      })
      s.on('error', () => {
        if (ws.readyState === 1) ws.send(frame(connId, T_CLOSE, undefined, peer))
        s.destroy()
      })
    } else if (type === T_DATA) {
      conns.get(key)?.write(b.subarray(5))
    } else if (type === T_CLOSE) {
      conns.get(key)?.end()
      conns.delete(key)
    }
  })
  ws.addEventListener('close', () => {
    if (current?.ws === ws) {
      current = null
      onChange(null)
    }
  })

  current = {
    state,
    ws,
    stop: () => {
      for (const s of conns.values()) s.destroy()
      conns.clear()
      ws.close()
    }
  }
  return state
}

/** Guest side: open a local port that tunnels to the host's world. */
export async function joinRoom(relay: string, code: string, onChange: (s: RoomState | null) => void): Promise<RoomState> {
  leaveRoom()
  code = code.trim().toUpperCase()
  if (!/^[A-Z0-9]{6,12}$/.test(code)) throw new Error('BAD_ROOM_CODE')
  const ws = await openWs(wsUrl(relay, code, 'guest'))
  const conns = new Map<number, Socket>()
  let nextConn = 1

  const server: Server = createServer((sock) => {
    const id = nextConn++ & 0xffff
    conns.set(id, sock)
    sock.setNoDelay(true)
    sock.setTimeout(20000, () => sock.destroy())
    ws.send(frame(id, T_OPEN))
    sock.on('data', (d: Buffer) => sendData(ws, id, d))
    sock.on('close', () => {
      conns.delete(id)
      if (ws.readyState === 1) ws.send(frame(id, T_CLOSE))
    })
    sock.on('error', () => sock.destroy())
  })
  const localPort: number = await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => resolve((server.address() as any).port))
  })

  const state: RoomState = { role: 'guest', code, localPort, peers: 1 }
  ws.addEventListener('message', (e) => {
    if (typeof e.data === 'string') return
    const b = new Uint8Array(e.data as ArrayBuffer)
    if (b.length < 3) return
    const id = (b[0] << 8) | b[1]
    const type = b[2]
    const s = conns.get(id)
    if (!s) return
    if (type === T_DATA) s.write(b.subarray(3))
    else if (type === T_CLOSE) s.end()
  })
  ws.addEventListener('close', () => {
    for (const s of conns.values()) s.destroy()
    server.close()
    if (current?.ws === ws) {
      current = null
      onChange(null)
    }
  })

  current = {
    state,
    ws,
    stop: () => {
      for (const s of conns.values()) s.destroy()
      server.close()
      ws.close()
    }
  }
  return state
}
