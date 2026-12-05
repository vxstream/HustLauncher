import { createHash } from 'crypto'
import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync } from 'fs'
import { dirname } from 'path'
import { Readable } from 'stream'
import { pipeline } from 'stream/promises'

export const UA = 'HustLauncher/1.0 (hust-launcher)'

export async function getJson<T = any>(url: string, init?: RequestInit, retries = 3): Promise<T> {
  let err: unknown
  for (let i = 0; i < retries; i++) {
    try {
      const r = await fetch(url, { ...init, headers: { 'User-Agent': UA, ...(init?.headers || {}) } })
      if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`)
      return (await r.json()) as T
    } catch (e) {
      err = e
      await new Promise((res) => setTimeout(res, 400 * (i + 1)))
    }
  }
  throw err
}

export function sha1File(file: string): string {
  return createHash('sha1').update(readFileSync(file)).digest('hex')
}

export interface DlTask {
  url: string
  dest: string
  sha1?: string
  size?: number
}

function fileOk(t: DlTask): boolean {
  if (!existsSync(t.dest)) return false
  if (t.size != null && statSync(t.dest).size !== t.size) return false
  if (t.sha1) {
    try {
      return sha1File(t.dest) === t.sha1
    } catch {
      return false
    }
  }
  return true
}

export async function downloadFile(t: DlTask, retries = 4): Promise<void> {
  if (fileOk(t)) return
  mkdirSync(dirname(t.dest), { recursive: true })
  let err: unknown
  for (let i = 0; i < retries; i++) {
    const tmp = t.dest + '.part'
    try {
      const r = await fetch(t.url, { headers: { 'User-Agent': UA }, redirect: 'follow' })
      if (!r.ok || !r.body) throw new Error(`HTTP ${r.status} ${t.url}`)
      await pipeline(Readable.fromWeb(r.body as any), createWriteStream(tmp))
      if (t.sha1 && sha1File(tmp) !== t.sha1) throw new Error(`SHA1 mismatch ${t.url}`)
      renameSync(tmp, t.dest)
      return
    } catch (e) {
      err = e
      try {
        unlinkSync(tmp)
      } catch {
        /* ignore */
      }
      await new Promise((res) => setTimeout(res, 500 * (i + 1)))
    }
  }
  throw err
}

export async function downloadMany(
  tasks: DlTask[],
  concurrency: number,
  onProgress?: (done: number, total: number) => void,
  signal?: AbortSignal
): Promise<void> {
  let idx = 0
  let done = 0
  const total = tasks.length
  const worker = async (): Promise<void> => {
    while (idx < total) {
      if (signal?.aborted) throw new Error('aborted')
      const t = tasks[idx++]
      await downloadFile(t)
      done++
      onProgress?.(done, total)
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(total, 1)) }, worker))
}
