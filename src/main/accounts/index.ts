import { randomUUID, createHash } from 'crypto'
import { safeStorage } from 'electron'
import { P } from '../paths'
import { readJson, writeJson } from '../store'
import { UA } from '../net'
import { SkinProfile, skinServerMetadataBase64, skinServerUrl, storeSkinPng, isPng, pngSize } from '../skins/server'

export type AccountType = 'offline' | 'elyby' | 'microsoft'

export interface Account {
  id: string
  type: AccountType
  username: string
  uuid: string // 32 hex chars
  email?: string
  skinHash?: string
  skinModel?: 'default' | 'slim'
  secret?: string // encrypted json: { accessToken, clientToken?, refreshToken? }
  expiresAt?: number
}

export interface PublicAccount {
  id: string
  type: AccountType
  username: string
  uuid: string
  email?: string
  skinHash?: string
  skinModel?: 'default' | 'slim'
}

const ELY_AUTH = 'https://authserver.ely.by/auth'
export const ELY_AUTHLIB = 'https://authserver.ely.by/api/authlib-injector'
const MS_CLIENT_ID = process.env.HUST_MS_CLIENT_ID || ''

function load(): Account[] {
  return readJson<Account[]>(P.accounts(), [])
}
function save(list: Account[]): void {
  writeJson(P.accounts(), list)
}

function enc(o: unknown): string {
  const s = JSON.stringify(o)
  return safeStorage.isEncryptionAvailable() ? 'e:' + safeStorage.encryptString(s).toString('base64') : 'p:' + Buffer.from(s).toString('base64')
}
function dec<T>(s?: string): T | null {
  if (!s) return null
  try {
    if (s.startsWith('e:')) return JSON.parse(safeStorage.decryptString(Buffer.from(s.slice(2), 'base64')))
    return JSON.parse(Buffer.from(s.slice(2), 'base64').toString())
  } catch {
    return null
  }
}

export function offlineUuid(name: string): string {
  const h = createHash('md5').update('OfflinePlayer:' + name).digest()
  h[6] = (h[6] & 0x0f) | 0x30
  h[8] = (h[8] & 0x3f) | 0x80
  return h.toString('hex')
}

const pub = (a: Account): PublicAccount => ({
  id: a.id,
  type: a.type,
  username: a.username,
  uuid: a.uuid,
  email: a.email,
  skinHash: a.skinHash,
  skinModel: a.skinModel
})

export const listAccounts = (): PublicAccount[] => load().map(pub)
export const getAccount = (id: string): Account | undefined => load().find((a) => a.id === id)

/** profiles served by the local skin server (offline accounts only) */
export function skinProfiles(): SkinProfile[] {
  return load()
    .filter((a) => a.type === 'offline')
    .map((a) => ({ uuid: a.uuid, name: a.username, skinHash: a.skinHash, skinModel: a.skinModel }))
}

export function addOffline(username: string): PublicAccount {
  const name = username.trim()
  if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) throw new Error('INVALID_NICK')
  const list = load()
  if (list.some((a) => a.type === 'offline' && a.username.toLowerCase() === name.toLowerCase())) throw new Error('ACCOUNT_EXISTS')
  const a: Account = { id: randomUUID(), type: 'offline', username: name, uuid: offlineUuid(name) }
  list.push(a)
  save(list)
  return pub(a)
}

export function setOfflineSkin(id: string, png: Buffer, model: 'default' | 'slim'): PublicAccount {
  if (!isPng(png)) throw new Error('SKIN_NOT_PNG')
  const { w, h } = pngSize(png)
  if (w !== 64 || (h !== 64 && h !== 32)) throw new Error('SKIN_BAD_SIZE')
  const list = load()
  const a = list.find((x) => x.id === id)
  if (!a || a.type !== 'offline') throw new Error('NOT_OFFLINE')
  a.skinHash = storeSkinPng(png)
  a.skinModel = model
  save(list)
  return pub(a)
}

export function clearOfflineSkin(id: string): PublicAccount {
  const list = load()
  const a = list.find((x) => x.id === id)
  if (!a) throw new Error('NOT_FOUND')
  delete a.skinHash
  save(list)
  return pub(a)
}

export function removeAccount(id: string): void {
  save(load().filter((a) => a.id !== id))
}

// ---------------- Ely.by ----------------

async function post(url: string, body: unknown, headers: Record<string, string> = {}): Promise<{ status: number; json: any }> {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': UA, ...headers },
    body: JSON.stringify(body)
  })
  let json: any = null
  try {
    json = await r.json()
  } catch {
    /* empty body */
  }
  return { status: r.status, json }
}

export async function addElyby(login: string, password: string, totp?: string): Promise<PublicAccount> {
  const clientToken = randomUUID().replace(/-/g, '')
  const { status, json } = await post(`${ELY_AUTH}/authenticate`, {
    username: login,
    password: totp ? `${password}:${totp}` : password,
    clientToken,
    requestUser: true
  })
  if (status !== 200) {
    const msg = String(json?.errorMessage || '')
    if (/two.?factor|token/i.test(msg) && !totp) throw new Error('ELY_2FA_REQUIRED')
    if (json?.error === 'ForbiddenOperationException') throw new Error('ELY_BAD_CREDENTIALS')
    throw new Error(msg || `Ely.by error ${status}`)
  }
  const prof = json.selectedProfile
  if (!prof) throw new Error('ELY_NO_PROFILE')
  const list = load().filter((a) => !(a.type === 'elyby' && a.uuid === prof.id))
  const a: Account = {
    id: randomUUID(),
    type: 'elyby',
    username: prof.name,
    uuid: prof.id,
    email: json.user?.email || login,
    secret: enc({ accessToken: json.accessToken, clientToken })
  }
  list.push(a)
  save(list)
  return pub(a)
}

async function refreshEly(a: Account): Promise<Account> {
  const s = dec<{ accessToken: string; clientToken: string }>(a.secret)
  if (!s) throw new Error('ELY_RELOGIN')
  const v = await post(`${ELY_AUTH}/validate`, { accessToken: s.accessToken })
  if (v.status === 200 || v.status === 204) return a
  const r = await post(`${ELY_AUTH}/refresh`, { accessToken: s.accessToken, clientToken: s.clientToken })
  if (r.status !== 200) throw new Error('ELY_RELOGIN')
  const list = load()
  const x = list.find((q) => q.id === a.id)!
  x.secret = enc({ accessToken: r.json.accessToken, clientToken: s.clientToken })
  save(list)
  return x
}

// ---------------- Microsoft (device code) ----------------

export const microsoftAvailable = (): boolean => !!MS_CLIENT_ID

const MS_BASE = 'https://login.microsoftonline.com/consumers/oauth2/v2.0'

async function form(url: string, data: Record<string, string>): Promise<any> {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
    body: new URLSearchParams(data)
  })
  return r.json()
}

export async function msStart(): Promise<{ userCode: string; verificationUri: string; deviceCode: string; interval: number; expiresIn: number }> {
  if (!MS_CLIENT_ID) throw new Error('MS_NO_CLIENT_ID')
  const j = await form(`${MS_BASE}/devicecode`, { client_id: MS_CLIENT_ID, scope: 'XboxLive.signin offline_access' })
  if (!j.device_code) throw new Error(j.error_description || 'MS_DEVICECODE_FAILED')
  return { userCode: j.user_code, verificationUri: j.verification_uri, deviceCode: j.device_code, interval: j.interval || 5, expiresIn: j.expires_in }
}

export async function msFinish(deviceCode: string, interval: number, expiresIn: number): Promise<PublicAccount> {
  const until = Date.now() + expiresIn * 1000
  let tok: any
  while (Date.now() < until) {
    await new Promise((r) => setTimeout(r, interval * 1000))
    tok = await form(`${MS_BASE}/token`, {
      client_id: MS_CLIENT_ID,
      grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      device_code: deviceCode
    })
    if (tok.access_token) break
    if (tok.error && tok.error !== 'authorization_pending' && tok.error !== 'slow_down') throw new Error(tok.error_description || tok.error)
  }
  if (!tok?.access_token) throw new Error('MS_TIMEOUT')
  return msComplete(tok.access_token, tok.refresh_token)
}

async function msChain(msAccess: string): Promise<{ mcToken: string; expiresIn: number; name: string; id: string }> {
  const xbl = await post('https://user.auth.xboxlive.com/user/authenticate', {
    Properties: { AuthMethod: 'RPS', SiteName: 'user.auth.xboxlive.com', RpsTicket: 'd=' + msAccess },
    RelyingParty: 'http://auth.xboxlive.com',
    TokenType: 'JWT'
  })
  if (xbl.status !== 200) throw new Error('XBL_FAILED')
  const xsts = await post('https://xsts.auth.xboxlive.com/xsts/authorize', {
    Properties: { SandboxId: 'RETAIL', UserTokens: [xbl.json.Token] },
    RelyingParty: 'rp://api.minecraftservices.com/',
    TokenType: 'JWT'
  })
  if (xsts.status !== 200) throw new Error(xsts.json?.XErr === 2148916233 ? 'XBOX_NO_ACCOUNT' : 'XSTS_FAILED')
  const uhs = xsts.json.DisplayClaims.xui[0].uhs
  const mc = await post('https://api.minecraftservices.com/authentication/login_with_xbox', {
    identityToken: `XBL3.0 x=${uhs};${xsts.json.Token}`
  })
  if (mc.status !== 200) throw new Error('MC_LOGIN_FAILED')
  const pr = await fetch('https://api.minecraftservices.com/minecraft/profile', { headers: { Authorization: `Bearer ${mc.json.access_token}`, 'User-Agent': UA } })
  if (pr.status !== 200) throw new Error('MC_NO_LICENSE')
  const p: any = await pr.json()
  return { mcToken: mc.json.access_token, expiresIn: mc.json.expires_in, name: p.name, id: p.id }
}

async function msComplete(msAccess: string, refresh: string): Promise<PublicAccount> {
  const c = await msChain(msAccess)
  const list = load().filter((a) => !(a.type === 'microsoft' && a.uuid === c.id))
  const a: Account = {
    id: randomUUID(),
    type: 'microsoft',
    username: c.name,
    uuid: c.id,
    secret: enc({ accessToken: c.mcToken, refreshToken: refresh }),
    expiresAt: Date.now() + c.expiresIn * 1000 - 60000
  }
  list.push(a)
  save(list)
  return pub(a)
}

async function refreshMs(a: Account): Promise<Account> {
  if (a.expiresAt && a.expiresAt > Date.now()) return a
  const s = dec<{ refreshToken: string }>(a.secret)
  if (!s?.refreshToken) throw new Error('MS_RELOGIN')
  const t = await form(`${MS_BASE}/token`, {
    client_id: MS_CLIENT_ID,
    grant_type: 'refresh_token',
    refresh_token: s.refreshToken,
    scope: 'XboxLive.signin offline_access'
  })
  if (!t.access_token) throw new Error('MS_RELOGIN')
  const c = await msChain(t.access_token)
  const list = load()
  const x = list.find((q) => q.id === a.id)!
  x.secret = enc({ accessToken: c.mcToken, refreshToken: t.refresh_token || s.refreshToken })
  x.expiresAt = Date.now() + c.expiresIn * 1000 - 60000
  x.username = c.name
  save(list)
  return x
}

// ---------------- launch credentials ----------------

export interface Credentials {
  username: string
  uuid: string
  accessToken: string
  userType: 'msa' | 'mojang' | 'legacy'
  authlibUrl?: string
  authlibPrefetched?: string
}

export async function credentialsFor(id: string): Promise<Credentials> {
  let a = getAccount(id)
  if (!a) throw new Error('ACCOUNT_NOT_FOUND')
  if (a.type === 'offline') {
    return {
      username: a.username,
      uuid: a.uuid,
      accessToken: randomUUID().replace(/-/g, ''),
      userType: 'mojang',
      authlibUrl: skinServerUrl(),
      authlibPrefetched: skinServerMetadataBase64()
    }
  }
  if (a.type === 'elyby') {
    a = await refreshEly(a)
    const s = dec<{ accessToken: string }>(a.secret)!
    return { username: a.username, uuid: a.uuid, accessToken: s.accessToken, userType: 'mojang', authlibUrl: ELY_AUTHLIB }
  }
  a = await refreshMs(a)
  const s = dec<{ accessToken: string }>(a.secret)!
  return { username: a.username, uuid: a.uuid, accessToken: s.accessToken, userType: 'msa' }
}
