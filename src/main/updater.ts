import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { createWriteStream, mkdirSync, writeFileSync, chmodSync } from 'fs'
import { join } from 'path'
import { spawn } from 'child_process'
import { UA } from './net'

let win: BrowserWindow | null = null
export function setUpdaterWindow(w: BrowserWindow): void { win = w }

interface UpdateInfo { version: string; notes: string; url: string; pubDate: string; manual?: boolean }
const REPO_OWNER = 'vxstream'
const REPO_NAME = 'HustLauncher'
const CURRENT_VERSION = app.getVersion()

async function fetchLatest(): Promise<UpdateInfo | null> {
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`, { headers: { 'User-Agent': UA, Accept: 'application/vnd.github+json' } })
    if (!r.ok) return null
    const rel = await r.json()
    const portable = Boolean(process.env.PORTABLE_EXECUTABLE_FILE)
    const wanted = process.platform === 'win32' ? (portable ? /Portable.*\.exe$/i : /Setup.*\.exe$/i) : process.env.APPIMAGE ? /\.AppImage$/i : /$^/
    const asset = rel.assets.find((a: any) => wanted.test(a.name))
    return { version: rel.tag_name.replace(/^v/, ''), notes: rel.body || '', url: asset?.browser_download_url || rel.html_url, pubDate: rel.published_at, manual: !asset }
  } catch { return null }
}

function compareVersion(a: string, b: string): number {
  const pa = a.split('.').map(Number); const pb = b.split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d }
  return 0
}

export async function checkForUpdate(silent = false): Promise<UpdateInfo | null> {
  const info = await fetchLatest()
  if (!info || compareVersion(info.version, CURRENT_VERSION) <= 0) return null
  if (!silent && win) {
    const { response } = await dialog.showMessageBox(win, { type: 'info', title: 'Доступно обновление', message: `Версия ${info.version} готова к установке`, detail: info.notes.slice(0, 500), buttons: ['Скачать и установить', 'Позже'], defaultId: 0, cancelId: 1 })
    if (response === 0) void installUpdate(info)
  }
  return info
}

export async function installUpdate(info: UpdateInfo): Promise<void> {
  if (!app.isPackaged) throw new Error('UPDATER_DEV_BUILD')
  if (info.manual) { await shell.openExternal(info.url); return }
  const portable = process.env.PORTABLE_EXECUTABLE_FILE
  const executable = process.platform === 'win32' ? portable || app.getPath('exe') : process.env.APPIMAGE || app.getPath('exe')
  const dir = join(app.getPath('temp'), 'hust-launcher-update')
  mkdirSync(dir, { recursive: true })
  const downloaded = join(dir, process.platform === 'win32' ? 'HustLauncher-update.exe' : 'HustLauncher-update.AppImage')
  const r = await fetch(info.url, { headers: { 'User-Agent': UA } })
  if (!r.ok || !r.body) throw new Error(`UPDATE_DOWNLOAD_${r.status}`)
  const total = Number(r.headers.get('content-length') || 0)
  let done = 0
  const out = createWriteStream(downloaded)
  const reader = r.body.getReader()
  try {
    while (true) {
      const part = await reader.read()
      if (part.done) break
      done += part.value.byteLength
      if (!out.write(Buffer.from(part.value))) await new Promise<void>((resolve) => out.once('drain', resolve))
      win?.webContents.send('updater:progress', { downloaded: done, total })
    }
  } finally { await new Promise<void>((resolve, reject) => { out.end(() => resolve()); out.on('error', reject) }) }
  const pid = process.pid
  if (process.platform === 'win32' && !portable) {
    spawn(downloaded, ['/S', '--updated'], { detached: true, stdio: 'ignore' }).unref()
  } else if (process.platform === 'win32') {
    const script = join(dir, 'update.cmd')
    const q = (s: string): string => `"${s.replace(/"/g, '""')}"`
    writeFileSync(script, `@echo off\r\n:wait\r\ntasklist /FI "PID eq ${pid}" | find "${pid}" >nul && (timeout /t 1 /nobreak >nul & goto wait)\r\nmove /Y ${q(downloaded)} ${q(executable)} >nul\r\nstart "" ${q(executable)}\r\ndel "%~f0"\r\n`)
    spawn('cmd.exe', ['/d', '/c', script], { detached: true, windowsHide: true, stdio: 'ignore' }).unref()
  } else {
    const script = join(dir, 'update.sh')
    const q = (s: string): string => `'${s.replace(/'/g, `'\\''`)}'`
    writeFileSync(script, `#!/bin/sh\nwhile kill -0 ${pid} 2>/dev/null; do sleep 1; done\nmv -f ${q(downloaded)} ${q(executable)}\nchmod +x ${q(executable)}\nexec ${q(executable)}\nrm -f "$0"\n`)
    chmodSync(script, 0o755)
    spawn('sh', [script], { detached: true, stdio: 'ignore' }).unref()
  }
  app.quit()
}

ipcMain.handle('updater:check', async (_e, silent: boolean) => checkForUpdate(silent))
ipcMain.handle('updater:install', async (_e, info: UpdateInfo) => installUpdate(info))
ipcMain.handle('updater:currentVersion', () => CURRENT_VERSION)
