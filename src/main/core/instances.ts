import { randomUUID } from 'crypto'
import { existsSync, mkdirSync, rmSync } from 'fs'
import { join } from 'path'
import { P } from '../paths'
import { readJson, writeJson } from '../store'
import { LoaderType } from './loaders'

export interface Instance {
  id: string
  name: string
  type: LoaderType
  mcVersion: string
  loaderVersion: string
  versionId: string // resolved version json id (empty until installed)
  dir: string
  createdAt: number
  lastPlayed: number | null
  javaPath: string
  memoryMb: number | null
  jvmArgs: string
  disableUpdates: boolean
  icon: string
}

function load(): Instance[] {
  return readJson<Instance[]>(P.instancesDb(), [])
}
function save(l: Instance[]): void {
  writeJson(P.instancesDb(), l)
}

export const listInstances = (): Instance[] => load()
export const getInstance = (id: string): Instance | undefined => load().find((i) => i.id === id)

export function createInstance(p: { name: string; type: LoaderType; mcVersion: string; loaderVersion?: string; dir?: string; icon?: string }): Instance {
  const name = p.name.trim() || `${p.type} ${p.mcVersion}`
  const id = randomUUID()
  const safe = name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
  let dir = p.dir?.trim() || join(P.instances(), safe)
  if (!p.dir && existsSync(dir)) dir = join(P.instances(), `${safe}-${id.slice(0, 6)}`)
  mkdirSync(dir, { recursive: true })
  for (const sub of ['mods', 'resourcepacks', 'shaderpacks', 'saves', 'config']) mkdirSync(join(dir, sub), { recursive: true })
  const inst: Instance = {
    id,
    name,
    type: p.type,
    mcVersion: p.mcVersion,
    loaderVersion: p.loaderVersion || '',
    versionId: p.type === 'vanilla' ? p.mcVersion : '',
    dir,
    createdAt: Date.now(),
    lastPlayed: null,
    javaPath: '',
    memoryMb: null,
    jvmArgs: '',
    disableUpdates: false,
    icon: p.icon || 'grass_block'
  }
  const l = load()
  l.push(inst)
  save(l)
  return inst
}

export function updateInstance(id: string, patch: Partial<Instance>): Instance {
  const l = load()
  const i = l.find((x) => x.id === id)
  if (!i) throw new Error('INSTANCE_NOT_FOUND')
  const { id: _id, ...rest } = patch
  Object.assign(i, rest)
  save(l)
  return i
}

export function deleteInstance(id: string, removeFiles: boolean): void {
  const l = load()
  const i = l.find((x) => x.id === id)
  if (!i) return
  save(l.filter((x) => x.id !== id))
  if (removeFiles && i.dir.startsWith(P.instances())) rmSync(i.dir, { recursive: true, force: true })
}
