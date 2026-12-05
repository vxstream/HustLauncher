import AdmZip from 'adm-zip'
import { existsSync, mkdirSync, statSync } from 'fs'
import { join, resolve, sep } from 'path'
import { downloadMany } from '../net'
import { createInstance, Instance } from '../core/instances'
import { LoaderType } from '../core/loaders'

const EXPORT_DIRS = ['mods', 'config', 'resourcepacks', 'shaderpacks', 'datapacks']
const EXPORT_FILES = ['options.txt', 'servers.dat']

interface HustManifest {
  format: 'hustpack'
  version: 1
  name: string
  type: LoaderType
  mcVersion: string
  loaderVersion: string
}

export function exportInstance(inst: Instance, destDir: string): string {
  const zip = new AdmZip()
  const manifest: HustManifest = {
    format: 'hustpack',
    version: 1,
    name: inst.name,
    type: inst.type,
    mcVersion: inst.mcVersion,
    loaderVersion: inst.loaderVersion
  }
  zip.addFile('hustpack.json', Buffer.from(JSON.stringify(manifest, null, 2)))
  for (const d of EXPORT_DIRS) {
    const p = join(inst.dir, d)
    if (existsSync(p) && statSync(p).isDirectory()) zip.addLocalFolder(p, `overrides/${d}`)
  }
  for (const f of EXPORT_FILES) {
    const p = join(inst.dir, f)
    if (existsSync(p)) zip.addLocalFile(p, 'overrides')
  }
  mkdirSync(destDir, { recursive: true })
  const out = join(destDir, `${inst.name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')}.hustpack`)
  zip.writeZip(out)
  return out
}

function safeExtract(zip: AdmZip, prefix: string, dir: string): void {
  const root = resolve(dir) + sep
  for (const e of zip.getEntries()) {
    if (e.isDirectory || !e.entryName.startsWith(prefix)) continue
    const rel = e.entryName.slice(prefix.length)
    const target = resolve(dir, rel)
    if (!target.startsWith(root)) continue // zip-slip guard
    mkdirSync(join(target, '..'), { recursive: true })
    zip.extractEntryTo(e, join(target, '..'), false, true, false, target.split(sep).pop())
  }
}

export async function importPack(file: string, threads: number): Promise<Instance> {
  const zip = new AdmZip(file)
  const hust = zip.getEntry('hustpack.json')
  if (hust) {
    const m = JSON.parse(hust.getData().toString('utf8')) as HustManifest
    const inst = createInstance({ name: m.name, type: m.type, mcVersion: m.mcVersion, loaderVersion: m.loaderVersion })
    safeExtract(zip, 'overrides/', inst.dir)
    return inst
  }
  const mr = zip.getEntry('modrinth.index.json')
  if (!mr) throw new Error('UNKNOWN_PACK_FORMAT')
  const idx = JSON.parse(mr.getData().toString('utf8'))
  const deps = idx.dependencies || {}
  let type: LoaderType = 'vanilla'
  let loaderVersion = ''
  if (deps['fabric-loader']) (type = 'fabric', (loaderVersion = deps['fabric-loader']))
  else if (deps['quilt-loader']) (type = 'quilt', (loaderVersion = deps['quilt-loader']))
  else if (deps['neoforge']) (type = 'neoforge', (loaderVersion = deps['neoforge']))
  else if (deps['forge']) (type = 'forge', (loaderVersion = deps['forge']))
  const inst = createInstance({ name: idx.name || 'Modpack', type, mcVersion: deps.minecraft, loaderVersion })
  const root = resolve(inst.dir) + sep
  const tasks = (idx.files || [])
    .filter((f: any) => f.env?.client !== 'unsupported')
    .map((f: any) => ({ url: f.downloads[0], dest: resolve(inst.dir, f.path), sha1: f.hashes?.sha1, size: f.fileSize }))
    .filter((t: any) => t.dest.startsWith(root))
  await downloadMany(tasks, threads)
  safeExtract(zip, 'overrides/', inst.dir)
  safeExtract(zip, 'client-overrides/', inst.dir)
  return inst
}
