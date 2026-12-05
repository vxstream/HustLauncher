import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { join } from 'path'
import { P } from './paths'
import { UA } from './net'

let win: BrowserWindow | null = null

export function setUpdaterWindow(w: BrowserWindow): void { win = w }

interface UpdateInfo {
  version: string
  notes: string
  url: string
  pubDate: string
}

const REPO_OWNER = 'vxstream'
const REPO_NAME = 'HustLauncher'
const CURRENT_VERSION = app.getVersion()

async function fetchLatest(): Promise<UpdateInfo | null> {
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`, {
      headers: { 'User-Agent': UA, Accept: 'application/vnd.github+json' }
    })
    if (!r.ok) return null
    const rel = await r.json()
    const wanted = process.platform === 'win32' ? /\.exe$/i : /\.AppImage$/i
    const asset = rel.assets.find((a: any) => wanted.test(a.name))
    if (!asset) return null
    return {
      version: rel.tag_name.replace(/^v/, ''),
      notes: rel.body || '',
      url: asset.browser_download_url,
      pubDate: rel.published_at
    }
  } catch {
    return null
  }
}

function compareVersion(a: string, b: string): number {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const na = pa[i] || 0
    const nb = pb[i] || 0
    if (na !== nb) return na - nb
  }
  return 0
}

export async function checkForUpdate(silent = false): Promise<UpdateInfo | null> {
  const info = await fetchLatest()
  if (!info) return null
  if (compareVersion(info.version, CURRENT_VERSION) <= 0) return null
  if (!silent && win) {
    const { response } = await dialog.showMessageBox(win, {
      type: 'info',
      title: 'Доступно обновление',
      message: `Версия ${info.version} готова к установке`,
      detail: info.notes.slice(0, 500),
      buttons: ['Скачать сейчас', 'Позже'],
      defaultId: 0,
      cancelId: 1
    })
    if (response === 0) await shell.openExternal(info.url)
  }
  return info
}

ipcMain.handle('updater:check', async (_e, silent: boolean) => checkForUpdate(silent))
ipcMain.handle('updater:currentVersion', () => CURRENT_VERSION)

app.whenReady().then(() => {
  setTimeout(() => checkForUpdate(true), 5000)
})
