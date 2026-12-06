import { create } from 'zustand'
import { Account, GameEvent, Instance, RoomState, Settings, api } from './api'
import { dict, Key } from './i18n'

export type Page = 'home' | 'instances' | 'accounts' | 'friends' | 'logs' | 'settings'

export type ModalState =
  | null
  | { type: 'addAccount' }
  | { type: 'skin'; accountId: string }
  | { type: 'createInstance' }
  | { type: 'instanceSettings'; id: string; tab?: string }
  | { type: 'deleteInstance'; id: string }
  | { type: 'exportInstance'; id: string }
  | { type: 'importInstance' }
  | { type: 'about' }
  | { type: 'update'; info: any }
  | { type: 'wallpaper' }

export interface LaunchState {
  stage: string
  done?: number
  total?: number
  message?: string
  lanPort?: number
  active: boolean
  error?: string
  logs: string[]
}

interface State {
  ready: boolean
  settings: Settings
  accounts: Account[]
  instances: Instance[]
  page: Page
  modal: ModalState
  launches: Record<string, LaunchState>
  launchView: string | null
  room: RoomState | null
  toast: { text: string; kind: 'ok' | 'err' } | null
  logs: string[]
  init: () => Promise<void>
  go: (p: Page) => void
  open: (m: ModalState) => void
  closeModal: () => void
  refresh: () => Promise<void>
  saveSettings: (p: Partial<Settings>) => Promise<void>
  setRoom: (room: RoomState | null) => void
  say: (text: string, kind?: 'ok' | 'err') => void
  play: (instanceId: string, server?: string) => Promise<void>
  stop: (instanceId: string) => Promise<void>
  setLaunchView: (id: string | null) => void
}

const emptySettings: Settings = {
  language: 'ru',
  theme: 'dark',
  autostart: false,
  checkUpdates: true,
  maxMemoryMb: 4096,
  javaPath: '',
  closeOnLaunch: false,
  downloadThreads: 12,
  selectedAccount: null,
  selectedInstance: null,
  relayUrl: '',
  wallpaper: '',
  wallpaperDarkness: 58,
  showUsernameInHero: true
}

let toastTimer: ReturnType<typeof setTimeout> | undefined

export const useApp = create<State>((set, get) => ({
  ready: false,
  settings: emptySettings,
  accounts: [],
  instances: [],
  page: 'home',
  modal: null,
  launches: {},
  launchView: null,
  room: null,
  toast: null,
  logs: [],

  async init() {
    const [settings, accounts, instances, room, logs] = await Promise.all([api.settings.get(), api.acc.list(), api.inst.list(), api.room.state(), api.logs()])
    set({ settings, accounts, instances, room, logs, ready: true })
    window.hust.on('room:state', (s) => set({ room: s }))
    if (settings.checkUpdates) {
      const info = await window.hust.invoke('updater:check', true)
      if (info) set({ modal: { type: 'update', info } })
    }
    window.hust.on('game:event', (e: GameEvent) => {
      const prev = get().launches[e.instanceId]
       const next: any = { ...(prev || { active: true, logs: [] }), stage: e.stage, done: e.done, total: e.total, message: e.message, logs: prev?.logs ? [...prev.logs] : [] }
       if (e.log) next.logs = [...next.logs, e.log].slice(-300)
      if (e.stage === 'lan' && e.port) next.lanPort = e.port
      if (e.stage === 'lan') next.stage = prev?.stage || 'running'
      if (e.stage === 'running') next.active = true
      if (e.message) next.message = e.message
      if (e.stage === 'exited') {
        next.active = false
        if (e.code && e.code !== 0) next.error = `${dict[get().settings.language].gameCrashed} (code ${e.code})`
      }
      if (e.stage === 'error') {
        next.active = false
        next.error = e.message || 'error'
      }
      const instanceRunning = e.stage === 'running' || e.stage === 'lan'
      const instanceStopped = e.stage === 'exited' || e.stage === 'error'
      const instances = (instanceRunning || instanceStopped)
        ? get().instances.map((i) => i.id === e.instanceId ? { ...i, running: instanceRunning } : i)
        : get().instances
      set({ launches: { ...get().launches, [e.instanceId]: next }, instances })
      // The launch dialog is only for preparation. Once the main process has
      // confirmed a live Minecraft client, close it explicitly instead of
      // relying on a later instance-list refresh.
      if (e.stage === 'exited' || e.stage === 'error' || e.stage === 'running') void get().refresh()
    })
    window.hust.on('game:log', (line: { instanceId: string; line: string }) => {
      set((s) => ({ logs: [...s.logs, `[${line.instanceId.slice(0, 8)}] ${line.line}`].slice(-2000) }))
    })
  },

  go: (page) => set({ page }),
  open: (modal) => set({ modal }),
  closeModal: () => set({ modal: null }),

  async refresh() {
    const [accounts, instances] = await Promise.all([api.acc.list(), api.inst.list()])
    const s = get().settings
    const patch: Partial<Settings> = {}
    if (!accounts.find((a) => a.id === s.selectedAccount)) patch.selectedAccount = accounts[0]?.id ?? null
    set({ accounts, instances })
    if (Object.keys(patch).length) await get().saveSettings(patch)
  },

  async saveSettings(p) {
    const settings = await api.settings.set(p)
    set({ settings })
  },

  setRoom: (room) => set({ room }),

  say(text, kind = 'ok') {
    set({ toast: { text, kind } })
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => set({ toast: null }), 4000)
  },

  async play(instanceId, server) {
    const { settings, accounts } = get()
    const acc = accounts.find((a) => a.id === settings.selectedAccount) || accounts[0]
    if (!acc) {
      get().say(dict[settings.language].noAccount, 'err')
      set({ page: 'accounts' })
      return
    }
     set({ launches: { ...get().launches, [instanceId]: { stage: 'prepare', active: true, logs: [] } }, launchView: instanceId })
    await get().saveSettings({ selectedInstance: instanceId })
    try {
      await api.game.start(instanceId, acc.id, server)
    } catch (e: any) {
      set({ launches: { ...get().launches, [instanceId]: { stage: 'error', active: false, error: e.message, logs: [] } } })
    }
  },

  async stop(instanceId) {
    await api.game.stop(instanceId)
  },

  setLaunchView: (launchView) => set({ launchView })
}))

export function useT(): (k: Key) => string {
  const lang = useApp((s) => s.settings.language)
  return (k) => dict[lang][k] ?? k
}

export function errText(e: unknown, t: (k: Key) => string): string {
  const m = e instanceof Error ? e.message : String(e)
  const map: Record<string, string> = {
    INVALID_NICK: 'Ник: 3–16 символов, латиница, цифры и _',
    ACCOUNT_EXISTS: 'Такой аккаунт уже есть',
    ELY_BAD_CREDENTIALS: 'Неверный логин или пароль',
    ELY_2FA_REQUIRED: t('elyTotp'),
    SKIN_NOT_PNG: 'Файл не является PNG',
    SKIN_BAD_SIZE: 'Скин должен быть 64×64 или 64×32',
    RELAY_NOT_SET: t('relayMissing'),
    RELAY_UNREACHABLE: 'Сервер для игры с друзьями недоступен',
    'room-taken': 'Комната уже занята',
    'no-host': 'Хост не найден. Проверьте код',
    'host-left': 'Хост закрыл комнату',
    NO_COMPATIBLE_VERSION: 'Нет совместимой версии для этой сборки',
    MS_NO_CLIENT_ID: t('msUnavailable')
  }
  return map[m] || m
}
