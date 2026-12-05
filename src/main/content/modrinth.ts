import { createHash } from 'crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync } from 'fs'
import { join } from 'path'
import { downloadFile, getJson, UA } from '../net'

const API = 'https://api.modrinth.com/v2'

export type ContentKind = 'mod' | 'resourcepack' | 'shader' | 'datapack'

export const kindDir: Record<ContentKind, string> = {
  mod: 'mods',
  resourcepack: 'resourcepacks',
  shader: 'shaderpacks',
  datapack: 'datapacks'
}

export interface SearchHit {
  id: string
  slug: string
  title: string
  description: string
  icon: string | null
  downloads: number
  author: string
}

export async function search(kind: ContentKind, query: string, mc: string, loader: string, offset = 0): Promise<SearchHit[]> {
  const facets: string[][] = [[`project_type:${kind === 'shader' ? 'shader' : kind}`]]
  if (mc) facets.push([`versions:${mc}`])
  if (kind === 'mod' && loader && loader !== 'vanilla') facets.push([`categories:${loader}`])
  const u = `${API}/search?query=${encodeURIComponent(query)}&limit=20&offset=${offset}&facets=${encodeURIComponent(JSON.stringify(facets))}`
  const r = await getJson<any>(u)
  return r.hits.map((h: any) => ({
    id: h.project_id,
    slug: h.slug,
    title: h.title,
    description: h.description,
    icon: h.icon_url,
    downloads: h.downloads,
    author: h.author
  }))
}

export async function projectDetails(projectId: string): Promise<any> {
  const p = await getJson<any>(`${API}/project/${encodeURIComponent(projectId)}`)
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    description: p.description,
    body: p.body || '',
    icon: p.icon_url || null,
    downloads: p.downloads || 0,
    author: p.team || p.author || '',
    categories: p.categories || [],
    license: p.license,
    source_url: p.source_url,
    issues_url: p.issues_url,
    wiki_url: p.wiki_url,
    discord_url: p.discord_url,
    gallery: (p.gallery || []).map((g: any) => ({ url: g.url, title: g.title, description: g.description }))
  }
}

async function versionsFor(projectId: string, kind: ContentKind, mc: string, loader: string): Promise<any[]> {
  const p = new URLSearchParams({ game_versions: JSON.stringify([mc]) })
  if (kind === 'mod' && loader !== 'vanilla') {
    const l = loader === 'quilt' ? ['quilt', 'fabric'] : [loader]
    p.set('loaders', JSON.stringify(l))
  }
  return getJson<any[]>(`${API}/project/${projectId}/version?${p}`)
}

export async function listProjectVersions(projectId: string, kind: ContentKind, mc: string, loader: string): Promise<any[]> {
  const versions = await versionsFor(projectId, kind, mc, loader)
  return versions.map((v) => ({ id: v.id, name: v.name, version_number: v.version_number, version_type: v.version_type, date_published: v.date_published, loaders: v.loaders, game_versions: v.game_versions }))
}

export interface InstalledEntry {
  file: string
  enabled: boolean
  sha1: string
  size: number
  name: string
  version?: string
  projectId?: string
  title?: string
  icon?: string | null
}

function sha1(file: string): string {
  return createHash('sha1').update(readFileSync(file)).digest('hex')
}

export async function listInstalled(dir: string, kind: ContentKind): Promise<InstalledEntry[]> {
  const folder = join(dir, kindDir[kind])
  if (!existsSync(folder)) return []
  const files = readdirSync(folder).filter((f) => {
    const st = statSync(join(folder, f))
    if (kind === 'mod') return st.isFile() && /\.jar(\.disabled)?$/.test(f)
    return st.isFile() && /\.zip(\.disabled)?$/.test(f) || (kind === 'shader' && st.isDirectory())
  })
  const entries: InstalledEntry[] = files.map((f) => {
    const full = join(folder, f)
    const isFile = statSync(full).isFile()
    return {
      file: f,
      enabled: !f.endsWith('.disabled'),
      sha1: isFile ? sha1(full) : '',
      size: isFile ? statSync(full).size : 0,
      name: f.replace(/\.disabled$/, '')
    }
  })
  const hashes = entries.map((e) => e.sha1).filter(Boolean)
  if (hashes.length) {
    try {
      const r = await fetch(`${API}/version_files`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': UA },
        body: JSON.stringify({ hashes, algorithm: 'sha1' })
      })
      if (r.ok) {
        const map: Record<string, any> = await r.json()
        const ids = [...new Set(Object.values(map).map((v) => v.project_id))]
        let projects: Record<string, any> = {}
        if (ids.length) {
          const ps = await getJson<any[]>(`${API}/projects?ids=${encodeURIComponent(JSON.stringify(ids))}`)
          projects = Object.fromEntries(ps.map((p) => [p.id, p]))
        }
        for (const e of entries) {
          const v = map[e.sha1]
          if (!v) continue
          e.projectId = v.project_id
          e.version = v.version_number
          e.title = projects[v.project_id]?.title
          e.icon = projects[v.project_id]?.icon_url ?? null
        }
      }
    } catch {
      /* offline: show plain file names */
    }
  }
  return entries
}

async function installVersion(v: any, folder: string, installed: Set<string>, mc: string, loader: string, kind: ContentKind): Promise<void> {
  const file = v.files.find((f: any) => f.primary) || v.files[0]
  if (!file) throw new Error('NO_FILE')
  mkdirSync(folder, { recursive: true })
  await downloadFile({ url: file.url, dest: join(folder, file.filename), sha1: file.hashes?.sha1, size: file.size })
  installed.add(v.project_id)
  for (const dep of v.dependencies || []) {
    if (dep.dependency_type !== 'required' || !dep.project_id || installed.has(dep.project_id)) continue
    installed.add(dep.project_id)
    const vs = await versionsFor(dep.project_id, kind, mc, loader)
    if (vs[0]) await installVersion(vs[0], folder, installed, mc, loader, kind)
  }
}

export async function installProject(dir: string, kind: ContentKind, projectId: string, mc: string, loader: string, versionId?: string): Promise<void> {
  const vs = await versionsFor(projectId, kind, mc, loader)
  const selected = versionId ? vs.find((v) => v.id === versionId) : vs[0]
  if (!selected) throw new Error(versionId ? 'VERSION_NOT_COMPATIBLE' : 'NO_COMPATIBLE_VERSION')
  const existing = await listInstalled(dir, kind)
  const installed = new Set(existing.map((e) => e.projectId).filter(Boolean) as string[])
  installed.delete(projectId)
  await installVersion(selected, join(dir, kindDir[kind]), installed, mc, loader, kind)
}

export function setEnabled(dir: string, kind: ContentKind, file: string, enabled: boolean): void {
  const folder = join(dir, kindDir[kind])
  const cur = join(folder, file)
  const base = file.replace(/\.disabled$/, '')
  const target = join(folder, enabled ? base : base + '.disabled')
  if (cur !== target && existsSync(cur)) renameSync(cur, target)
}

export function removeFile(dir: string, kind: ContentKind, file: string): void {
  const p = join(dir, kindDir[kind], file)
  if (p.startsWith(join(dir, kindDir[kind]))) rmSync(p, { recursive: true, force: true })
}

/** Checks Modrinth for newer versions by file hash. Returns map sha1 -> latest version. */
export async function checkUpdates(dir: string, kind: ContentKind, mc: string, loader: string): Promise<Record<string, any>> {
  const entries = (await listInstalled(dir, kind)).filter((e) => e.sha1)
  if (!entries.length) return {}
  const body: any = { hashes: entries.map((e) => e.sha1), algorithm: 'sha1', game_versions: [mc] }
  if (kind === 'mod' && loader !== 'vanilla') body.loaders = loader === 'quilt' ? ['quilt', 'fabric'] : [loader]
  const r = await fetch(`${API}/version_files/update`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': UA },
    body: JSON.stringify(body)
  })
  if (!r.ok) return {}
  const map: Record<string, any> = await r.json()
  const out: Record<string, any> = {}
  for (const e of entries) {
    const v = map[e.sha1]
    if (!v) continue
    const f = v.files.find((x: any) => x.primary) || v.files[0]
    if (f && f.hashes?.sha1 !== e.sha1) out[e.sha1] = v
  }
  return out
}

export async function updateAll(dir: string, kind: ContentKind, mc: string, loader: string): Promise<number> {
  const ups = await checkUpdates(dir, kind, mc, loader)
  const entries = await listInstalled(dir, kind)
  let n = 0
  for (const e of entries) {
    const v = ups[e.sha1]
    if (!v) continue
    const f = v.files.find((x: any) => x.primary) || v.files[0]
    await downloadFile({ url: f.url, dest: join(dir, kindDir[kind], f.filename), sha1: f.hashes?.sha1, size: f.size })
    if (f.filename !== e.name) removeFile(dir, kind, e.file)
    n++
  }
  return n
}
