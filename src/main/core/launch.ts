import { ChildProcess, spawn } from 'child_process'
import { createHash } from 'crypto'
import { existsSync, mkdirSync, readdirSync, rmSync, createWriteStream } from 'fs'
import { delimiter, join } from 'path'
import AdmZip from 'adm-zip'
import { P } from '../paths'
import { loadVersionJson, osName, resolveLibraries, ruleAllows } from './versions'

export interface LaunchAccount {
  username: string
  uuid: string
  accessToken: string
  userType: 'msa' | 'mojang' | 'legacy'
  /** yggdrasil API root for authlib-injector (offline skin server / ely.by) */
  authlibUrl?: string
  /** pre-fetched yggdrasil metadata, base64 (speeds startup, avoids a request) */
  authlibPrefetched?: string
}

export interface LaunchOptions {
  versionId: string
  gameDir: string
  javaPath: string
  account: LaunchAccount
  maxMemoryMb: number
  extraJvm?: string[]
  extraGame?: string[]
  authlibJar?: string
  quickPlayServer?: string
  width?: number
  height?: number
  onLog?: (line: string) => void
}

function extractNatives(vj: any, versionId: string): string {
  const libs = resolveLibraries(vj).filter((l) => l.native)
  const key = createHash('sha1').update(libs.map((l) => l.path).join('|')).digest('hex').slice(0, 10)
  const dir = join(P.versions(), versionId, `natives-${key}`)
  const marker = join(dir, '.ok')
  if (existsSync(marker)) return dir
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  const exts = process.platform === 'win32' ? ['.dll'] : process.platform === 'darwin' ? ['.dylib', '.jnilib'] : ['.so']
  for (const l of libs) {
    const jar = join(P.libraries(), l.path)
    if (!existsSync(jar)) continue
    const zip = new AdmZip(jar)
    for (const e of zip.getEntries()) {
      if (e.isDirectory) continue
      if (e.entryName.startsWith('META-INF')) continue
      if (l.extract?.exclude?.some((x) => e.entryName.startsWith(x))) continue
      const name = e.entryName.split('/').pop()!
      if (!exts.some((x) => name.endsWith(x))) continue
      zip.extractEntryTo(e, dir, false, true)
    }
  }
  const { writeFileSync } = require('fs')
  writeFileSync(marker, '1')
  return dir
}

function flattenArgs(list: any[] | undefined, features: Record<string, boolean>): string[] {
  const out: string[] = []
  for (const a of list || []) {
    if (typeof a === 'string') {
      out.push(a)
      continue
    }
    if (!ruleAllows(a.rules, features)) continue
    const v = a.value
    if (Array.isArray(v)) out.push(...v)
    else if (v != null) out.push(v)
  }
  return out
}

function fill(s: string, vars: Record<string, string>): string {
  return s.replace(/\$\{([^}]+)\}/g, (m, k) => (k in vars ? vars[k] : m))
}

export function buildCommand(o: LaunchOptions): { cmd: string; args: string[]; cwd: string; vj: any } {
  const vj = loadVersionJson(o.versionId)
  const baseId = vj.jar || o.versionId
  // legacy classifier natives are extracted only; new-style "...:natives-<os>" jars also stay on the classpath
  // because recent LWJGL versions extract their own libraries from there
  const libs = resolveLibraries(vj).filter((l) => !l.native || /:natives-/.test(l.name))
  // inheritsFrom merges loader libraries before vanilla libraries. A plain
  // path de-duplication is not enough: Fabric profiles can contain ASM (or
  // another Maven module) in two different versions, which makes Fabric
  // abort with "duplicate ASM classes found on classpath". Keep the first
  // artifact for each Maven module; it is the loader/profile version.
  const seenModules = new Set<string>()
  // ASM is a family of five artifacts. Fabric's profile can override the
  // vanilla ASM version, but the inherited JSON still contains the old
  // `asm:9.6`. Keeping only `asm:9.10.1` is required because Fabric checks
  // duplicate classes across the whole family, not only the `asm` artifact.
  const asmVersion = libs.find((l) => /^org\.ow2\.asm:asm:\d/.test(l.name))?.name.split(':')[2]
  const cp: string[] = []
  for (const l of libs) {
    if (asmVersion && /^org\.ow2\.asm:asm(?:-[^:]+)?:\d/.test(l.name) && l.name.split(':')[2] !== asmVersion) continue
    // Native classifiers are deliberately separate from their regular jar.
    // Treating both as the same module would drop lwjgl.jar when the native
    // entry happens to appear first in the profile.
    const module = /:natives-/.test(l.name)
      ? l.name
      : l.name.split(':').slice(0, 2).join(':')
    if (seenModules.has(module)) continue
    seenModules.add(module)
    cp.push(join(P.libraries(), l.path))
  }
  cp.push(join(P.versions(), baseId, `${baseId}.jar`))

  const natives = extractNatives(vj, o.versionId)
  const features: Record<string, boolean> = {
    has_custom_resolution: !!(o.width && o.height),
    is_demo_user: false,
    has_quick_plays_support: true,
    is_quick_play_multiplayer: !!o.quickPlayServer
  }
  const assetsIdx = vj.assetIndex?.id || vj.assets || 'legacy'
  const vars: Record<string, string> = {
    auth_player_name: o.account.username,
    // Forge/NeoForge put "${version_name}.jar" in -DignoreList, so it must match the base client jar name
    version_name: baseId,
    game_directory: o.gameDir,
    assets_root: P.assets(),
    assets_index_name: assetsIdx,
    game_assets: join(P.assets(), 'virtual', assetsIdx),
    auth_uuid: o.account.uuid.replace(/-/g, ''),
    auth_access_token: o.account.accessToken,
    auth_session: `token:${o.account.accessToken}:${o.account.uuid.replace(/-/g, '')}`,
    user_type: o.account.userType,
    user_properties: '{}',
    version_type: vj.type || 'release',
    natives_directory: natives,
    launcher_name: 'HustLauncher',
    launcher_version: '1.0.0',
    classpath: cp.join(delimiter),
    classpath_separator: delimiter,
    library_directory: P.libraries(),
    clientid: '',
    auth_xuid: '',
    resolution_width: String(o.width || 854),
    resolution_height: String(o.height || 480),
    quickPlayMultiplayer: o.quickPlayServer || ''
  }

  let jvm: string[]
  let game: string[]
  if (vj.arguments) {
    jvm = flattenArgs(vj.arguments.jvm, features)
    game = flattenArgs(vj.arguments.game, features)
  } else {
    jvm = ['-Djava.library.path=${natives_directory}', '-cp', '${classpath}']
    game = String(vj.minecraftArguments || '').split(' ').filter(Boolean)
  }
  if (!jvm.some((a) => a.includes('${classpath}'))) jvm.push('-cp', '${classpath}')
  if (!jvm.some((a) => a.includes('java.library.path'))) jvm.unshift('-Djava.library.path=${natives_directory}')

  const pre: string[] = [`-Xmx${o.maxMemoryMb}M`, `-Xms${Math.min(512, o.maxMemoryMb)}M`]
  if (o.account.authlibUrl && o.authlibJar) {
    pre.push(`-javaagent:${o.authlibJar}=${o.account.authlibUrl}`)
    pre.push('-Dauthlibinjector.noShowServerName')
    pre.push('-Dauthlibinjector.disableHttpd')
    if (o.account.authlibPrefetched) pre.push(`-Dauthlibinjector.yggdrasil.prefetched=${o.account.authlibPrefetched}`)
  }
  if (osName() === 'osx') pre.push('-XstartOnFirstThread')

  const args = [...pre, ...(o.extraJvm || []), ...jvm.map((a) => fill(a, vars)), vj.mainClass, ...game.map((a) => fill(a, vars)), ...(o.extraGame || [])]
  // Minecraft 26.x loads LWJGL before the regular client bootstrap. Keep the
  // native directory explicit even when the version JSON contains an empty or
  // stale java.library.path placeholder.
  const nativePathArgs = [`-Djava.library.path=${natives}`, `-Dorg.lwjgl.librarypath=${natives}`]
  for (const nativeArg of nativePathArgs) {
    const key = nativeArg.slice(0, nativeArg.indexOf('='))
    const index = args.findIndex((a) => a.startsWith(`${key}=`))
    if (index >= 0) args[index] = nativeArg
    else args.unshift(nativeArg)
  }
  if (o.quickPlayServer && !args.includes('--quickPlayMultiplayer')) {
    args.push('--quickPlayMultiplayer', o.quickPlayServer)
  }
  // drop dangling optional args whose value placeholder stayed empty
  const cleaned: string[] = []
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--quickPlayMultiplayer' && !args[i + 1]) continue
    cleaned.push(args[i])
  }
  mkdirSync(o.gameDir, { recursive: true })
  return { cmd: o.javaPath, args: cleaned, cwd: o.gameDir, vj }
}

export function launchGame(o: LaunchOptions): { child: ChildProcess; logFile: string } {
  const { cmd, args, cwd } = buildCommand(o)
  const logDir = join(o.gameDir, 'logs')
  mkdirSync(logDir, { recursive: true })
  const logFile = join(logDir, 'launcher-last.log')
  const log = createWriteStream(logFile)
  const javaCmd = process.platform === 'win32' ? cmd.replace(/javaw\.exe$/i, 'java.exe') : cmd
  const child = spawn(javaCmd, args, {
    cwd,
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
    // The game must survive launcher exit. On Unix this also gives us a
    // separate process group so Stop can terminate Minecraft without killing
    // Electron or unrelated processes.
    detached: true
  })
  const onData = (b: Buffer): void => {
    log.write(b)
    if (o.onLog) for (const l of b.toString('utf8').split(/\r?\n/)) if (l) o.onLog(l)
  }
  child.stdout?.on('data', onData)
  child.stderr?.on('data', onData)
  child.on('close', () => log.end())
  child.unref()
  return { child, logFile }
}

export function hasInstalled(versionId: string): boolean {
  const dir = join(P.versions(), versionId)
  return existsSync(dir) && readdirSync(dir).some((f) => f.endsWith('.json'))
}
