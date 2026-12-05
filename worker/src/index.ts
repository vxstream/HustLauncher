// Hust:Launcher signaling + fallback relay.
// Host:  wss://<worker>/room/<CODE>?role=host
// Guest: wss://<worker>/room/<CODE>?role=guest
// Text frames are JSON signaling messages. Binary frames are relayed tunnel data:
//   guest -> host: [peerId u16][payload]   (peerId is filled in by the server)
//   host -> guest: [peerId u16][payload]   (routed to that guest, prefix stripped)

export interface Env {
  ROOMS: DurableObjectNamespace
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)
    const m = url.pathname.match(/^\/room\/([A-Z0-9]{6,12})$/)
    if (url.pathname === '/health') return new Response('ok')
    if (!m) return new Response('Hust:Launcher signaling', { status: 200 })
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected websocket', { status: 426 })
    const stub = env.ROOMS.get(env.ROOMS.idFromName(m[1]))
    return stub.fetch(req)
  }
}

const MAX_FRAME = 128 * 1024
const MAX_GUESTS = 8

export class Room {
  host: WebSocket | null = null
  guests = new Map<number, WebSocket>()
  nextId = 1

  async fetch(req: Request): Promise<Response> {
    const role = new URL(req.url).searchParams.get('role')
    const pair = new WebSocketPair()
    const [client, server] = Object.values(pair)
    server.accept()

    if (role === 'host') {
      if (this.host) {
        server.close(4001, 'room-taken')
        return new Response(null, { status: 101, webSocket: client })
      }
      this.host = server
      server.send(JSON.stringify({ t: 'ready' }))
      server.addEventListener('message', (e) => this.onHost(e))
      server.addEventListener('close', () => {
        this.host = null
        for (const g of this.guests.values()) g.close(4002, 'host-left')
        this.guests.clear()
      })
    } else {
      if (!this.host || this.guests.size >= MAX_GUESTS) {
        server.close(4003, this.host ? 'room-full' : 'no-host')
        return new Response(null, { status: 101, webSocket: client })
      }
      const id = this.nextId++
      this.guests.set(id, server)
      server.send(JSON.stringify({ t: 'welcome', id }))
      this.host.send(JSON.stringify({ t: 'peer-join', id }))
      server.addEventListener('message', (e) => this.onGuest(id, e))
      server.addEventListener('close', () => {
        this.guests.delete(id)
        this.host?.send(JSON.stringify({ t: 'peer-leave', id }))
      })
    }
    return new Response(null, { status: 101, webSocket: client })
  }

  tooBig(e: MessageEvent): boolean {
    const d = e.data as string | ArrayBuffer
    return (typeof d === 'string' ? d.length : d.byteLength) > MAX_FRAME
  }

  onHost(e: MessageEvent): void {
    if (this.tooBig(e)) return this.host?.close(1009, 'frame-too-large')
    if (typeof e.data === 'string') {
      let m: any
      try { m = JSON.parse(e.data) } catch { return }
      const g = this.guests.get(m.to)
      if (g) g.send(JSON.stringify({ ...m, from: 0 }))
    } else {
      const buf = new Uint8Array(e.data as ArrayBuffer)
      if (buf.length < 2) return
      const id = (buf[0] << 8) | buf[1]
      this.guests.get(id)?.send(buf.subarray(2))
    }
  }

  onGuest(id: number, e: MessageEvent): void {
    if (!this.host) return
    if (this.tooBig(e)) return this.guests.get(id)?.close(1009, 'frame-too-large')
    if (typeof e.data === 'string') {
      let m: any
      try { m = JSON.parse(e.data) } catch { return }
      this.host.send(JSON.stringify({ ...m, from: id }))
    } else {
      const p = new Uint8Array(e.data as ArrayBuffer)
      const out = new Uint8Array(p.length + 2)
      out[0] = id >> 8
      out[1] = id & 255
      out.set(p, 2)
      this.host.send(out)
    }
  }
}
