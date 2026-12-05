import { createHash, createSign, generateKeyPairSync } from 'crypto'
import { createServer, IncomingMessage, Server, ServerResponse } from 'http'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { P } from '../paths'

export interface SkinProfile {
  uuid: string // 32 hex chars, no dashes
  name: string
  skinHash?: string
  skinModel?: 'default' | 'slim'
  capeHash?: string
}

type ProfileProvider = () => SkinProfile[]

let server: Server | null = null
let port = 0
let provider: ProfileProvider = () => []
let keys: { publicKey: string; privateKey: string } | null = null

const joined = new Map<string, { uuid: string; name: string }>() // serverId -> profile

function loadKeys(): { publicKey: string; privateKey: string } {
  if (keys) return keys
  const file = join(P.skins(), 'keys.json')
  mkdirSync(P.skins(), { recursive: true })
  if (existsSync(file)) {
    keys = JSON.parse(readFileSync(file, 'utf8'))
  } else {
    const { publicKey, privateKey } = generateKeyPairSync('rsa', {
      modulusLength: 4096,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
    })
    keys = { publicKey, privateKey }
    writeFileSync(file, JSON.stringify(keys))
  }
  return keys!
}

export function storeSkinPng(png: Buffer): string {
  const hash = createHash('sha256').update(png).digest('hex')
  mkdirSync(join(P.skins(), 'textures'), { recursive: true })
  writeFileSync(join(P.skins(), 'textures', `${hash}.png`), png)
  return hash
}

export function isPng(b: Buffer): boolean {
  return b.length > 24 && b.readUInt32BE(0) === 0x89504e47 && b.readUInt32BE(4) === 0x0d0a1a0a
}

export function pngSize(b: Buffer): { w: number; h: number } {
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }
}

function sign(value: string): string {
  const s = createSign('RSA-SHA1')
  s.update(value)
  return s.sign(loadKeys().privateKey, 'base64')
}

function profileJson(p: SkinProfile, withSig: boolean): any {
  const base = `http://127.0.0.1:${port}`
  const textures: any = {}
  if (p.skinHash) {
    textures.SKIN = { url: `${base}/textures/${p.skinHash}.png` }
    if (p.skinModel === 'slim') textures.SKIN.metadata = { model: 'slim' }
  }
  if (p.capeHash) textures.CAPE = { url: `${base}/textures/${p.capeHash}.png` }
  const value = Buffer.from(
    JSON.stringify({ timestamp: Date.now(), profileId: p.uuid, profileName: p.name, textures })
  ).toString('base64')
  const prop: any = { name: 'textures', value }
  if (withSig) prop.signature = sign(value)
  return { id: p.uuid, name: p.name, properties: [prop] }
}

function find(uuid: string): SkinProfile | undefined {
  const u = uuid.replace(/-/g, '').toLowerCase()
  return provider().find((p) => p.uuid.toLowerCase() === u)
}

function send(res: ServerResponse, code: number, body?: unknown): void {
  if (body === undefined) {
    res.writeHead(code)
    res.end()
    return
  }
  const s = JSON.stringify(body)
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(s) })
  res.end(s)
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
  })
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  const path = url.pathname

  if (path === '/' || path === '') {
    return send(res, 200, {
      meta: { serverName: 'Hust:Launcher Local Skins', implementationName: 'hust-launcher', implementationVersion: '1.0.0' },
      skinDomains: ['127.0.0.1', 'localhost'],
      signaturePublickey: loadKeys().publicKey
    })
  }

  if (path === '/minecraftservices/publickeys' && req.method === 'GET') {
    const der = loadKeys().publicKey.replace(/-----[A-Z ]+-----|\s/g, '')
    return send(res, 200, { profilePropertyKeys: [{ publicKey: der }], playerCertificateKeys: [{ publicKey: der }] })
  }
  if (path === '/minecraftservices/player/attributes' && req.method === 'GET') {
    return send(res, 200, {
      privileges: {
        onlineChat: { enabled: true },
        multiplayerServer: { enabled: true },
        multiplayerRealms: { enabled: false },
        telemetry: { enabled: false }
      },
      profanityFilterPreferences: { profanityFilterOn: false },
      banStatus: { bannedScopes: {} }
    })
  }
  if (path === '/minecraftservices/privacy/blocklist' && req.method === 'GET') return send(res, 200, { blockedProfiles: [] })
  if (path === '/minecraftservices/player/certificates' && req.method === 'POST') return send(res, 404)

  const tex = path.match(/^\/textures\/([a-f0-9]{64})\.png$/)
  if (tex && req.method === 'GET') {
    const f = join(P.skins(), 'textures', `${tex[1]}.png`)
    if (!existsSync(f)) return send(res, 404)
    const buf = readFileSync(f)
    res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': buf.length })
    return void res.end(buf)
  }

  const prof = path.match(/^\/sessionserver\/session\/minecraft\/profile\/([0-9a-fA-F-]{32,36})$/)
  if (prof && req.method === 'GET') {
    const p = find(prof[1])
    if (!p) return send(res, 204)
    return send(res, 200, profileJson(p, url.searchParams.get('unsigned') === 'false'))
  }

  if (path === '/sessionserver/session/minecraft/join' && req.method === 'POST') {
    try {
      const b = JSON.parse(await readBody(req))
      const p = find(b.selectedProfile)
      if (p) joined.set(b.serverId, { uuid: p.uuid, name: p.name })
    } catch {
      /* ignore */
    }
    return send(res, 204)
  }

  if (path === '/sessionserver/session/minecraft/hasJoined' && req.method === 'GET') {
    const j = joined.get(url.searchParams.get('serverId') || '')
    const p = j && find(j.uuid)
    if (!p) return send(res, 204)
    return send(res, 200, profileJson(p, true))
  }

  if (path === '/api/profiles/minecraft' && req.method === 'POST') {
    try {
      const names: string[] = JSON.parse(await readBody(req))
      const all = provider()
      return send(
        res,
        200,
        names.map((n) => all.find((p) => p.name.toLowerCase() === String(n).toLowerCase())).filter(Boolean).map((p) => ({ id: p!.uuid, name: p!.name }))
      )
    } catch {
      return send(res, 400, { error: 'IllegalArgumentException' })
    }
  }

  send(res, 404, { error: 'NotFound' })
}

export function startSkinServer(p: ProfileProvider): Promise<number> {
  provider = p
  if (server) return Promise.resolve(port)
  return new Promise((resolve, reject) => {
    const s = createServer((req, res) => {
      handle(req, res).catch(() => send(res, 500, { error: 'InternalError' }))
    })
    s.on('error', reject)
    s.listen(0, '127.0.0.1', () => {
      server = s
      port = (s.address() as any).port
      resolve(port)
    })
  })
}

export function skinServerUrl(): string {
  return `http://127.0.0.1:${port}`
}

export function skinServerMetadataBase64(): string {
  return Buffer.from(
    JSON.stringify({
      meta: { serverName: 'Hust:Launcher Local Skins', implementationName: 'hust-launcher', implementationVersion: '1.0.0' },
      skinDomains: ['127.0.0.1', 'localhost'],
      signaturePublickey: loadKeys().publicKey
    })
  ).toString('base64')
}
