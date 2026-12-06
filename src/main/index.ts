import { app, BrowserWindow, dialog, ipcMain, shell, Tray, Menu, nativeImage } from 'electron'
import { join } from 'path'
import { existsSync } from 'fs'
import { readFileSync } from 'fs'
import { P } from './paths'
import { DEFAULT_RELAY, Settings, defaultSettings, readJson, writeJson } from './store'
import * as acc from './accounts'
import { getManifest } from './core/versions'
import { getLoaderVersions, LoaderType } from './core/loaders'
import { createInstance, deleteInstance, getInstance, listInstances, updateInstance } from './core/instances'
import { cancelLaunch, isRunning, startGame, stopGame } from './game'
import { startSkinServer } from './skins/server'
import * as mr from './content/modrinth'
import { exportInstance, importPack } from './packs'
import { hostRoom, joinRoom, leaveRoom, roomState, RoomState } from './p2p'
import { setUpdaterWindow } from './updater'

let win: BrowserWindow | null = null
let tray: Tray | null = null
let quitting = false

const launcherIcon = (): string => join(__dirname, '../../build/icon.png')

const settings = (): Settings => ({ ...defaultSettings, ...readJson<Partial<Settings>>(P.settings(), {}) })

function createWindow(): void {
  // Set the application identity before BrowserWindow is created. This is
  // used by both X11 and Wayland for taskbar grouping and icon lookup.
  if (process.platform === 'linux') {
    app.setName('Hust Launcher')
    app.setAppUserModelId('app.hust.launcher')
  }
  win = new BrowserWindow({
    width: 1100,
    height: 700,
    minWidth: 960,
    minHeight: 620,
    frame: false,
    backgroundColor: '#1A1A1A',
    show: false,
    title: 'Hust:Launcher',
    icon: existsSync(launcherIcon()) ? launcherIcon() : undefined,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })
  if (process.platform === 'linux') {
    // Must match desktop StartupWMClass (Xorg) and provides the app identity
    // used by Wayland compositors for icon/taskbar grouping.
    win.setTitle('Hust Launcher')
    win.setIcon(launcherIcon())
  }
  // Electron's Linux desktop identity must be set before the first window is
  // shown; otherwise Wayland/Xorg may display the compositor's default icon.
  win.setMenuBarVisibility(false)
  win.once('ready-to-show', () => win?.show())
  win.on('close', (e) => {
    if (!quitting) {
      e.preventDefault()
      win?.hide()
    }
  })
  win.on('maximize', () => win?.webContents.send('win:maximized', true))
  win.on('unmaximize', () => win?.webContents.send('win:maximized', false))
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  setUpdaterWindow(win)
  if (process.env['ELECTRON_RENDERER_URL']) win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  else win.loadFile(join(__dirname, '../renderer/index.html'))
}

function createTray(): void {
  if (tray) return
  const image = existsSync(launcherIcon()) ? nativeImage.createFromPath(launcherIcon()) : nativeImage.createEmpty()
  tray = new Tray(image)
  tray.setToolTip('Hust:Launcher')
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Показать Hust:Launcher', click: () => { win?.show(); win?.focus() } },
    { type: 'separator' },
    { label: 'Выйти', click: () => { quitting = true; app.quit() } }
  ]))
  tray.on('click', () => { if (win?.isVisible()) win.hide(); else { win?.show(); win?.focus() } })
}

const handle = (ch: string, fn: (...a: any[]) => any): void => {
  ipcMain.handle(ch, async (_e, ...args) => {
    try {
      return { ok: true, data: await fn(...args) }
    } catch (e: any) {
      return { ok: false, error: e?.message || String(e) }
    }
  })
}

function registerIpc(): void {
  // window
  ipcMain.on('win:minimize', () => win?.minimize())
  ipcMain.on('win:maximize', () => (win?.isMaximized() ? win.unmaximize() : win?.maximize()))
  ipcMain.on('win:close', () => win?.close())
  handle('shell:open', (url: string) => {
    if (/^https:\/\//.test(url)) return shell.openExternal(url)
  })
  handle('shell:openPath', (p: string) => shell.openPath(p))
  handle('dialog:folder', async () => {
    const r = await dialog.showOpenDialog(win!, { properties: ['openDirectory', 'createDirectory'] })
    return r.canceled ? null : r.filePaths[0]
  })
  handle('dialog:file', async (filters: Electron.FileFilter[]) => {
    const r = await dialog.showOpenDialog(win!, { properties: ['openFile'], filters })
    return r.canceled ? null : r.filePaths[0]
  })
  handle('fs:readDataUrl', (path: string) => {
    const buf = readFileSync(path)
    const ext = path.split('.').pop()?.toLowerCase()
    const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg'
    return `data:${mime};base64,${buf.toString('base64')}`
  })

  // settings
  handle('settings:get', () => settings())
  handle('settings:set', (patch: Partial<Settings>) => {
    const n = { ...settings(), ...patch }
    writeJson(P.settings(), n)
    if (patch.autostart !== undefined) app.setLoginItemSettings({ openAtLogin: n.autostart })
    return n
  })
  handle('settings:reset', () => {
    const n = { ...defaultSettings }
    writeJson(P.settings(), n)
    app.setLoginItemSettings({ openAtLogin: n.autostart })
    return n
  })
  handle('app:info', () => ({ version: app.getVersion(), platform: process.platform, root: P.instances() }))
  handle('logs:list', () => {
    const out: string[] = []
    for (const i of listInstances()) {
      const file = join(i.dir, 'logs', 'launcher-last.log')
      try { out.push(`===== ${i.name} =====\n${readFileSync(file, 'utf8')}`) } catch { /* not launched yet */ }
    }
    return out.join('\n').split(/\r?\n/).slice(-4000)
  })

  // accounts
  handle('acc:list', () => acc.listAccounts())
  handle('acc:addOffline', (n: string) => acc.addOffline(n))
  handle('acc:addEly', (l: string, p: string, t?: string) => acc.addElyby(l, p, t))
  handle('acc:remove', (id: string) => acc.removeAccount(id))
  handle('acc:setSkin', (id: string, file: string, model: 'default' | 'slim') => acc.setOfflineSkin(id, readFileSync(file), model))
  handle('acc:clearSkin', (id: string) => acc.clearOfflineSkin(id))
  handle('acc:skinData', (hash: string) => {
    try {
      return 'data:image/png;base64,' + readFileSync(join(P.skins(), 'textures', `${hash}.png`)).toString('base64')
    } catch {
      return null
    }
  })
  handle('acc:msAvailable', () => acc.microsoftAvailable())
  handle('acc:msStart', async () => {
    const d = await acc.msStart()
    acc.msFinish(d.deviceCode, d.interval, d.expiresIn)
      .then((a) => win?.webContents.send('acc:msDone', { ok: true, account: a }))
      .catch((e) => win?.webContents.send('acc:msDone', { ok: false, error: e.message }))
    return { userCode: d.userCode, verificationUri: d.verificationUri }
  })

  // versions & instances
  handle('mc:versions', async () => (await getManifest()).versions.map((v) => ({ id: v.id, type: v.type, releaseTime: v.releaseTime })))
  handle('mc:loaderVersions', (t: LoaderType, mc: string) => getLoaderVersions(t, mc))
  handle('inst:list', () => listInstances().map((i) => ({ ...i, running: isRunning(i.id) })))
  handle('inst:create', (p: any) => createInstance(p))
  handle('inst:update', (id: string, patch: any) => updateInstance(id, patch))
  handle('inst:delete', (id: string, files: boolean) => deleteInstance(id, files))
  handle('inst:openDir', (id: string) => shell.openPath(getInstance(id)!.dir))
  handle('inst:export', (id: string, dir: string) => exportInstance(getInstance(id)!, dir))
  handle('inst:import', (file: string) => importPack(file, settings().downloadThreads))

  // game
  handle('game:start', async (instanceId: string, accountId: string, server?: string) => {
      void startGame(instanceId, accountId, settings(), (e) => {
        win?.webContents.send('game:event', e)
        if (e.message) win?.webContents.send('game:log', { instanceId, line: e.message })
        if (!settings().closeOnLaunch || !win) return
        // The launch dialog is for preparation. Once the Minecraft window is
        // confirmed, the instance card exposes Stop while the game runs.
        if (e.stage === 'running') win.hide()
        if (e.stage === 'exited' || e.stage === 'error') win.show()
      }, { quickPlayServer: server })
  })
  handle('game:cancel', (id: string) => cancelLaunch(id))
  handle('game:stop', (id: string) => stopGame(id))
  handle('game:isRunning', (id: string) => isRunning(id))

  // friends (relay tunnel)
  const roomEvent = (s: RoomState | null): void => win?.webContents.send('room:state', s)
  const relay = (): string => {
    return settings().relayUrl.trim() || DEFAULT_RELAY
  }
  handle('room:state', () => roomState())
  handle('room:host', async (port: number) => {
    const state = await hostRoom(relay(), port, roomEvent)
    roomEvent(state)
    return state
  })
  handle('room:join', async (code: string) => {
    const s = await joinRoom(relay(), code, roomEvent)
    roomEvent(s)
    return s
  })
  handle('room:leave', () => {
    leaveRoom()
    roomEvent(null)
  })

  // content
  handle('content:search', (k: mr.ContentKind, q: string, mc: string, l: string, off: number) => mr.search(k, q, mc, l, off))
  handle('content:versions', (pid: string, k: mr.ContentKind, mc: string, l: string) => mr.listProjectVersions(pid, k, mc, l))
  handle('content:project', (pid: string) => mr.projectDetails(pid))
  handle('content:list', (id: string, k: mr.ContentKind) => mr.listInstalled(getInstance(id)!.dir, k))
  handle('content:install', (id: string, k: mr.ContentKind, pid: string, versionId?: string) => {
    const i = getInstance(id)!
    return mr.installProject(i.dir, k, pid, i.mcVersion, i.type, versionId)
  })
  handle('content:toggle', (id: string, k: mr.ContentKind, f: string, en: boolean) => mr.setEnabled(getInstance(id)!.dir, k, f, en))
  handle('content:remove', (id: string, k: mr.ContentKind, f: string) => mr.removeFile(getInstance(id)!.dir, k, f))
  handle('content:updates', async (id: string, k: mr.ContentKind) => {
    const i = getInstance(id)!
    return Object.keys(await mr.checkUpdates(i.dir, k, i.mcVersion, i.type))
  })
  handle('content:updateAll', (id: string, k: mr.ContentKind) => {
    const i = getInstance(id)!
    return mr.updateAll(i.dir, k, i.mcVersion, i.type)
  })
}

const lock = app.requestSingleInstanceLock()
if (!lock) app.quit()
else {
  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore()
      win.focus()
    }
  })
  app.whenReady().then(async () => {
    await startSkinServer(acc.skinProfiles)
    registerIpc()
    createWindow()
    createTray()
  })
  // Closing the window means hide-to-tray. The game process is detached and
  // intentionally remains alive until the user presses Stop in the launcher.
  app.on('window-all-closed', () => { /* close is handled by BrowserWindow's tray handler */ })
}
