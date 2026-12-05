import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from 'fs'
import { dirname } from 'path'

export function readJson<T>(file: string, fallback: T): T {
  try {
    if (!existsSync(file)) return fallback
    return JSON.parse(readFileSync(file, 'utf8')) as T
  } catch {
    return fallback
  }
}

export function writeJson(file: string, data: unknown): void {
  mkdirSync(dirname(file), { recursive: true })
  const tmp = file + '.tmp'
  writeFileSync(tmp, JSON.stringify(data, null, 2))
  renameSync(tmp, file)
}

export interface Settings {
  language: 'ru' | 'en'
  theme: 'dark' | 'light' | 'amoled'
  autostart: boolean
  checkUpdates: boolean
  maxMemoryMb: number
  javaPath: string
  closeOnLaunch: boolean
  downloadThreads: number
  selectedAccount: string | null
  selectedInstance: string | null
  relayUrl: string
  wallpaper?: string
  banner?: string
  wallpaperDarkness: number
  showUsernameInHero: boolean
}

export const DEFAULT_RELAY = 'https://hust-signal.omnidsaf.workers.dev'

export const defaultSettings: Settings = {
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
  relayUrl: DEFAULT_RELAY,
  wallpaper: '',
  banner: '',
  wallpaperDarkness: 58,
  showUsernameInHero: true
}
