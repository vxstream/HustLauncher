import { spawn } from 'child_process'
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'fs'
import { join } from 'path'
import { P, rootDir } from '../paths'
import { downloadFile, getJson, UA } from '../net'
import { ensureVanillaJson, loadVersionJson } from './versions'
import { ensureRuntime } from './java'

export type LoaderType = 'vanilla' | 'fabric' | 'quilt' | 'forge' | 'neoforge'

const FABRIC_META = 'https://meta.fabricmc.net/v2'
const QUILT_META = 'https://meta.quiltmc.org/v3'
const FORGE_MAVEN = 'https://maven.minecraftforge.net/net/minecraftforge/forge'
const NEO_MAVEN = 'https://maven.neoforged.net/releases/net/neoforged/neoforge'

async function getText(url: string): Promise<string> {
  const r = await fetch(url, { headers: { 'User-Agent': UA } })
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`)
  return r.text()
}

function xmlVersions(xml: string): string[] {
  return [...xml.matchAll(/<version>([^<]+)<\/version>/g)].map((m) => m[1])
}

export async function getLoaderVersions(type: LoaderType, mc: string): Promise<string[]> {
  switch (type) {
    case 'fabric': {
      const l = await getJson<any[]>(`${FABRIC_META}/versions/loader/${mc}`)
      return l.map((x) => x.loader.version)
    }
    case 'quilt': {
      const l = await getJson<any[]>(`${QUILT_META}/versions/loader/${mc}`)
      return l.map((x) => x.loader.version)
    }
    case 'forge': {
      const all = xmlVersions(await getText(`${FORGE_MAVEN}/maven-metadata.xml`))
      return all
        .filter((v) => v.startsWith(mc + '-'))
        .map((v) => v.slice(mc.length + 1))
        .reverse()
    }
    case 'neoforge': {
      const all = xmlVersions(await getText(`${NEO_MAVEN}/maven-metadata.xml`))
      const parts = mc.split('.')
      const prefix = `${parts[1]}.${parts[2] || '0'}.`
      return all.filter((v) => v.startsWith(prefix) && !v.includes('snapshot')).reverse()
    }
    default:
      return []
  }
}

async function installProfileJson(url: string, id: string): Promise<string> {
  const j = await getJson<any>(url)
  j.id = id
  const dir = join(P.versions(), id)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, `${id}.json`), JSON.stringify(j, null, 2))
  return id
}

function runInstaller(javaBin: string, installer: string, onLog?: (l: string) => void): Promise<void> {
  const root = rootDir()
  // the installer requires a launcher_profiles.json in the target dir
  const lp = join(root, 'launcher_profiles.json')
  if (!existsSync(lp)) writeFileSync(lp, JSON.stringify({ profiles: {}, version: 3 }))
  const java = process.platform === 'win32' ? javaBin.replace(/javaw\.exe$/i, 'java.exe') : javaBin
  return new Promise((resolve, reject) => {
    const c = spawn(java, ['-jar', installer, '--installClient', root], { cwd: root })
    let tail = ''
    const on = (b: Buffer): void => {
      const s = b.toString()
      tail = (tail + s).slice(-4000)
      if (onLog) for (const l of s.split(/\r?\n/)) if (l) onLog(l)
    }
    c.stdout.on('data', on)
    c.stderr.on('data', on)
    c.on('error', reject)
    c.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`Installer exited with ${code}\n${tail}`))))
  })
}

function findInstalledId(prefix: RegExp): string | null {
  if (!existsSync(P.versions())) return null
  const hit = readdirSync(P.versions()).find((d) => prefix.test(d) && existsSync(join(P.versions(), d, `${d}.json`)))
  return hit || null
}

/**
 * Installs a loader for the given Minecraft version and returns the id of the
 * version json that should be launched.
 */
export async function installLoader(
  type: LoaderType,
  mc: string,
  loaderVersion: string,
  threads: number,
  onLog?: (l: string) => void
): Promise<string> {
  await ensureVanillaJson(mc)
  if (type === 'vanilla') return mc

  if (type === 'fabric') {
    const id = `fabric-loader-${loaderVersion}-${mc}`
    if (existsSync(join(P.versions(), id, `${id}.json`))) return id
    return installProfileJson(`${FABRIC_META}/versions/loader/${mc}/${loaderVersion}/profile/json`, id)
  }
  if (type === 'quilt') {
    const id = `quilt-loader-${loaderVersion}-${mc}`
    if (existsSync(join(P.versions(), id, `${id}.json`))) return id
    return installProfileJson(`${QUILT_META}/versions/loader/${mc}/${loaderVersion}/profile/json`, id)
  }

  // Forge / NeoForge go through the official installer, which needs a Java runtime
  const vj = loadVersionJson(mc)
  const java = await ensureRuntime(vj.javaVersion?.component || 'java-runtime-gamma', threads)
  let installerUrl: string
  let idPattern: RegExp
  if (type === 'forge') {
    const full = `${mc}-${loaderVersion}`
    installerUrl = `${FORGE_MAVEN}/${full}/forge-${full}-installer.jar`
    idPattern = new RegExp(`^${mc.replace(/\./g, '\\.')}-forge-${loaderVersion.replace(/\./g, '\\.')}$`)
  } else {
    installerUrl = `${NEO_MAVEN}/${loaderVersion}/neoforge-${loaderVersion}-installer.jar`
    idPattern = new RegExp(`^neoforge-${loaderVersion.replace(/\./g, '\\.')}$`)
  }
  const existing = findInstalledId(idPattern)
  if (existing) return existing
  const installer = join(P.tools(), 'installers', `${type}-${mc}-${loaderVersion}-installer.jar`)
  await downloadFile({ url: installerUrl, dest: installer })
  await runInstaller(java, installer, onLog)
  const id = findInstalledId(idPattern)
  if (!id) throw new Error(`${type} installer finished but version json was not found`)
  return id
}
