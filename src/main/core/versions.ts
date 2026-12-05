import { join } from 'path'
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'fs'
import { P } from '../paths'
import { DlTask, downloadFile, downloadMany, getJson } from '../net'

const MANIFEST_URL = 'https://launchermeta.mojang.com/mc/game/version_manifest_v2.json'
const RESOURCES_URL = 'https://resources.download.minecraft.net'

export interface ManifestEntry {
  id: string
  type: 'release' | 'snapshot' | 'old_beta' | 'old_alpha'
  url: string
  sha1: string
  releaseTime: string
}

export function osName(): 'windows' | 'linux' | 'osx' {
  return process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'osx' : 'linux'
}

export function osArch(): string {
  return process.arch === 'x64' ? 'x86_64' : process.arch
}

export async function getManifest(): Promise<{ latest: { release: string; snapshot: string }; versions: ManifestEntry[] }> {
  const cache = join(P.cache(), 'version_manifest.json')
  try {
    const m = await getJson<any>(MANIFEST_URL)
    mkdirSync(P.cache(), { recursive: true })
    writeFileSync(cache, JSON.stringify(m))
    return m
  } catch (e) {
    if (existsSync(cache)) return JSON.parse(readFileSync(cache, 'utf8'))
    throw e
  }
}

function ruleAllows(rules: any[] | undefined, features: Record<string, boolean> = {}): boolean {
  if (!rules || rules.length === 0) return true
  let allowed = false
  for (const r of rules) {
    let match = true
    if (r.os) {
      if (r.os.name && r.os.name !== osName()) match = false
      if (r.os.arch && r.os.arch !== osArch() && !(r.os.arch === 'x86' && process.arch === 'ia32')) match = false
    }
    if (r.features) {
      for (const [k, v] of Object.entries(r.features)) {
        if ((features[k] ?? false) !== v) match = false
      }
    }
    if (match) allowed = r.action === 'allow'
  }
  return allowed
}

export { ruleAllows }

/** Reads a version json from disk, resolving `inheritsFrom` and merging. */
export function loadVersionJson(id: string): any {
  const file = join(P.versions(), id, `${id}.json`)
  if (!existsSync(file)) throw new Error(`Version json not found: ${id}`)
  const j = JSON.parse(readFileSync(file, 'utf8'))
  if (!j.inheritsFrom) return j
  const parent = loadVersionJson(j.inheritsFrom)
  const merged: any = { ...parent, ...j }
  merged.libraries = [...(j.libraries || []), ...(parent.libraries || [])]
  const pa = parent.arguments || {}
  const ja = j.arguments || {}
  if (parent.arguments || j.arguments) {
    merged.arguments = {
      game: [...(pa.game || []), ...(ja.game || [])],
      jvm: [...(pa.jvm || []), ...(ja.jvm || [])]
    }
  }
  if (!j.minecraftArguments && parent.minecraftArguments && !j.arguments) merged.minecraftArguments = parent.minecraftArguments
  merged.assetIndex = j.assetIndex || parent.assetIndex
  merged.assets = j.assets || parent.assets
  merged.downloads = j.downloads || parent.downloads
  merged.javaVersion = j.javaVersion || parent.javaVersion
  merged.jar = j.jar || j.inheritsFrom
  return merged
}

export function listInstalledVersions(): string[] {
  if (!existsSync(P.versions())) return []
  return readdirSync(P.versions()).filter((d) => existsSync(join(P.versions(), d, `${d}.json`)))
}

export async function ensureVanillaJson(id: string): Promise<void> {
  const file = join(P.versions(), id, `${id}.json`)
  if (existsSync(file)) return
  const m = await getManifest()
  const e = m.versions.find((v) => v.id === id)
  if (!e) throw new Error(`Unknown Minecraft version: ${id}`)
  await downloadFile({ url: e.url, dest: file, sha1: e.sha1 })
}

export function mavenPath(name: string): string {
  // group:artifact:version[:classifier][@ext]
  let ext = 'jar'
  let n = name
  const at = n.indexOf('@')
  if (at >= 0) {
    ext = n.slice(at + 1)
    n = n.slice(0, at)
  }
  const [g, a, v, c] = n.split(':')
  const file = `${a}-${v}${c ? '-' + c : ''}.${ext}`
  return `${g.replace(/\./g, '/')}/${a}/${v}/${file}`
}

export interface LibInfo {
  name: string
  path: string
  url: string
  sha1?: string
  size?: number
  native: boolean
  extract?: { exclude?: string[] }
}

export function resolveLibraries(vj: any): LibInfo[] {
  const out: LibInfo[] = []
  for (const lib of vj.libraries || []) {
    if (!ruleAllows(lib.rules)) continue
    const dl = lib.downloads
    // Legacy natives (classifiers)
    if (lib.natives && lib.natives[osName()]) {
      const cls = String(lib.natives[osName()]).replace('${arch}', process.arch === 'x64' ? '64' : '32')
      const art = dl?.classifiers?.[cls]
      if (art) out.push({ name: lib.name, path: art.path, url: art.url, sha1: art.sha1, size: art.size, native: true, extract: lib.extract })
      if (dl?.artifact) out.push({ name: lib.name, path: dl.artifact.path, url: dl.artifact.url, sha1: dl.artifact.sha1, size: dl.artifact.size, native: false })
      continue
    }
    if (dl?.artifact) {
      const a = dl.artifact
      // new-style natives are separate libs named "...:natives-linux"
      const isNative = /:natives-/.test(lib.name)
      out.push({ name: lib.name, path: a.path, url: a.url, sha1: a.sha1, size: a.size, native: isNative, extract: lib.extract })
    } else if (lib.name) {
      // Fabric/Quilt/Forge style: maven url + name
      const path = mavenPath(lib.name)
      const base = (lib.url || 'https://libraries.minecraft.net/').replace(/\/?$/, '/')
      out.push({ name: lib.name, path, url: base + path, sha1: lib.sha1, size: lib.size, native: false })
    }
  }
  return out
}

export interface AssetProgress {
  (stage: string, done: number, total: number): void
}

export async function ensureGameFiles(id: string, threads: number, progress: AssetProgress, signal?: AbortSignal): Promise<any> {
  // Do not hide a missing/broken version manifest: without this file the
  // launcher used to leave the user on "Launching" with no useful reason.
  await ensureVanillaJson(id)
  let vj = loadVersionJson(id)
  const baseId = vj.jar || id

  // client jar
  const jarDir = join(P.versions(), baseId)
  const jarFile = join(jarDir, `${baseId}.jar`)
  if (vj.downloads?.client) {
    progress('client', 0, 1)
    await downloadFile({ url: vj.downloads.client.url, dest: jarFile, sha1: vj.downloads.client.sha1, size: vj.downloads.client.size })
    progress('client', 1, 1)
  }

  // libraries
  const libs = resolveLibraries(vj)
  const libTasks: DlTask[] = libs.map((l) => ({ url: l.url, dest: join(P.libraries(), l.path), sha1: l.sha1, size: l.size }))
  await downloadMany(libTasks, threads, (d, t) => progress('libraries', d, t), signal)

  // assets
  if (vj.assetIndex) {
    const idxFile = join(P.assets(), 'indexes', `${vj.assetIndex.id}.json`)
    await downloadFile({ url: vj.assetIndex.url, dest: idxFile, sha1: vj.assetIndex.sha1 })
    const idx = JSON.parse(readFileSync(idxFile, 'utf8'))
    const objs: Record<string, { hash: string; size: number }> = idx.objects || {}
    const seen = new Set<string>()
    const tasks: DlTask[] = []
    for (const o of Object.values(objs)) {
      if (seen.has(o.hash)) continue
      seen.add(o.hash)
      const sub = o.hash.slice(0, 2)
      tasks.push({ url: `${RESOURCES_URL}/${sub}/${o.hash}`, dest: join(P.assets(), 'objects', sub, o.hash), sha1: o.hash, size: o.size })
    }
    await downloadMany(tasks, threads, (d, t) => progress('assets', d, t), signal)

    // legacy / virtual asset layouts (pre-1.7 and 1.7.x)
    if (idx.virtual || idx.map_to_resources) {
      const dir = idx.map_to_resources ? null : join(P.assets(), 'virtual', vj.assetIndex.id)
      if (dir) {
        const { copyFileSync } = await import('fs')
        const { dirname } = await import('path')
        for (const [name, o] of Object.entries(objs)) {
          const dest = join(dir, name)
          if (existsSync(dest)) continue
          mkdirSync(dirname(dest), { recursive: true })
          copyFileSync(join(P.assets(), 'objects', o.hash.slice(0, 2), o.hash), dest)
        }
      }
    }
  }
  return vj
}
