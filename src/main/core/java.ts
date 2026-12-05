import { join } from 'path'
import { chmodSync, existsSync, mkdirSync, symlinkSync } from 'fs'
import { P } from '../paths'
import { DlTask, downloadFile, downloadMany, getJson } from '../net'

const ALL_URL = 'https://launchermeta.mojang.com/v1/products/java-runtime/2ec0cc96c44e5a76b9c8b7c39df7210883d12871/all.json'

function platformKey(): string {
  if (process.platform === 'win32') return process.arch === 'arm64' ? 'windows-arm64' : process.arch === 'ia32' ? 'windows-x86' : 'windows-x64'
  if (process.platform === 'darwin') return process.arch === 'arm64' ? 'mac-os-arm64' : 'mac-os'
  return process.arch === 'ia32' ? 'linux-i386' : 'linux'
}

export function javaBinName(): string {
  return process.platform === 'win32' ? 'javaw.exe' : 'java'
}

function runtimeHome(component: string): string {
  const base = join(P.runtime(), component, platformKey(), component)
  return process.platform === 'darwin' ? join(base, 'jre.bundle', 'Contents', 'Home') : base
}

export function runtimeJava(component: string): string {
  return join(runtimeHome(component), 'bin', javaBinName())
}

/** Ensures the Mojang-provided runtime for `component` exists and returns the path to its java binary. */
export async function ensureRuntime(
  component: string,
  threads: number,
  progress?: (done: number, total: number) => void
): Promise<string> {
  const javaBin = runtimeJava(component)
  const marker = join(P.runtime(), component, platformKey(), '.installed')
  if (existsSync(javaBin) && existsSync(marker)) return javaBin

  const all = await getJson<any>(ALL_URL)
  const entry = all[platformKey()]?.[component]?.[0]
  if (!entry) throw new Error(`Java runtime "${component}" is not available for ${platformKey()}`)
  const manifest = await getJson<any>(entry.manifest.url)

  const base = join(P.runtime(), component, platformKey(), component)
  const tasks: DlTask[] = []
  const exec: string[] = []
  const links: Array<[string, string]> = []
  for (const [rel, f] of Object.entries<any>(manifest.files)) {
    const dest = join(base, rel)
    if (f.type === 'directory') {
      mkdirSync(dest, { recursive: true })
    } else if (f.type === 'file') {
      const raw = f.downloads.raw
      tasks.push({ url: raw.url, dest, sha1: raw.sha1, size: raw.size })
      if (f.executable) exec.push(dest)
    } else if (f.type === 'link') {
      links.push([dest, f.target])
    }
  }
  await downloadMany(tasks, threads, progress)
  if (process.platform !== 'win32') {
    for (const f of exec) chmodSync(f, 0o755)
    for (const [dest, target] of links) {
      try {
        if (!existsSync(dest)) symlinkSync(target, dest)
      } catch {
        /* ignore */
      }
    }
  }
  const { writeFileSync } = await import('fs')
  writeFileSync(marker, new Date().toISOString())
  return javaBin
}

export async function resolveJava(vj: any, userPath: string, threads: number, progress?: (d: number, t: number) => void): Promise<string> {
  if (userPath && existsSync(userPath)) return userPath
  const component = vj.javaVersion?.component || 'jre-legacy'
  return ensureRuntime(component, threads, progress)
}

export { downloadFile }
