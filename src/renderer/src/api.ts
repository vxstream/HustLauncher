export type LoaderType = 'vanilla' | 'fabric' | 'quilt' | 'forge' | 'neoforge'
export type ContentKind = 'mod' | 'resourcepack' | 'shader' | 'datapack'

export interface Account {
  id: string
  type: 'offline' | 'elyby' | 'microsoft'
  username: string
  uuid: string
  email?: string
  skinHash?: string
  skinModel?: 'default' | 'slim'
}

export interface Instance {
  id: string
  name: string
  type: LoaderType
  mcVersion: string
  loaderVersion: string
  versionId: string
  dir: string
  createdAt: number
  lastPlayed: number | null
  javaPath: string
  memoryMb: number | null
  jvmArgs: string
  disableUpdates: boolean
  icon: string
  running?: boolean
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
  wallpaperDarkness: number
  showUsernameInHero: boolean
}

export interface McVersion {
  id: string
  type: 'release' | 'snapshot' | 'old_beta' | 'old_alpha'
  releaseTime: string
}

export interface GameEvent {
  instanceId: string
  stage: string
  done?: number
  total?: number
  message?: string
  code?: number | null
  port?: number
  log?: string
}

export interface InstalledEntry {
  file: string
  enabled: boolean
  sha1: string
  size: number
  name: string
  version?: string
  title?: string
  icon?: string | null
}

export interface SearchHit {
  id: string
  slug?: string
  title: string
  description: string
  icon: string | null
  downloads: number
  author: string
}

export interface ProjectDetails extends SearchHit {
  body: string
  categories: string[]
  license?: { id: string; name: string }
  source_url?: string | null
  issues_url?: string | null
  wiki_url?: string | null
  discord_url?: string | null
  gallery: Array<{ url: string; title?: string; description?: string }>
}

export interface RoomState {
  role: 'host' | 'guest'
  code: string
  localPort?: number
  peers: number
}

const i = (ch: string, ...a: any[]): Promise<any> => window.hust.invoke(ch, ...a)

export const api = {
  settings: {
    get: (): Promise<Settings> => i('settings:get'),
    set: (p: Partial<Settings>): Promise<Settings> => i('settings:set', p),
    reset: (): Promise<Settings> => i('settings:reset')
  },
  info: (): Promise<{ version: string; platform: string; root: string }> => i('app:info'),
  logs: (): Promise<string[]> => i('logs:list'),
  open: (url: string) => i('shell:open', url),
  openPath: (p: string) => i('shell:openPath', p),
  pickFolder: (): Promise<string | null> => i('dialog:folder'),
  pickFile: (filters: { name: string; extensions: string[] }[]): Promise<string | null> => i('dialog:file', filters),
  readFileAsDataUrl: (path: string): Promise<string> => i('fs:readDataUrl', path),
  acc: {
    list: (): Promise<Account[]> => i('acc:list'),
    addOffline: (n: string): Promise<Account> => i('acc:addOffline', n),
    addEly: (l: string, p: string, t?: string): Promise<Account> => i('acc:addEly', l, p, t),
    remove: (id: string) => i('acc:remove', id),
    setSkin: (id: string, file: string, model: 'default' | 'slim'): Promise<Account> => i('acc:setSkin', id, file, model),
    clearSkin: (id: string): Promise<Account> => i('acc:clearSkin', id),
    skinData: (hash: string): Promise<string | null> => i('acc:skinData', hash),
    msAvailable: (): Promise<boolean> => i('acc:msAvailable'),
    msStart: (): Promise<{ userCode: string; verificationUri: string }> => i('acc:msStart')
  },
  mc: {
    versions: (): Promise<McVersion[]> => i('mc:versions'),
    loaderVersions: (t: LoaderType, mc: string): Promise<string[]> => i('mc:loaderVersions', t, mc)
  },
  inst: {
    list: (): Promise<Instance[]> => i('inst:list'),
    create: (p: { name: string; type: LoaderType; mcVersion: string; loaderVersion?: string; dir?: string; icon?: string }): Promise<Instance> => i('inst:create', p),
    update: (id: string, p: Partial<Instance>): Promise<Instance> => i('inst:update', id, p),
    remove: (id: string, files: boolean) => i('inst:delete', id, files),
    openDir: (id: string) => i('inst:openDir', id),
    export: (id: string, dir: string): Promise<string> => i('inst:export', id, dir),
    import: (file: string): Promise<Instance> => i('inst:import', file)
  },
  game: {
    start: (inst: string, acc: string, server?: string) => i('game:start', inst, acc, server),
    cancel: (inst: string) => i('game:cancel', inst),
    stop: (inst: string) => i('game:stop', inst),
    isRunning: (inst: string): Promise<boolean> => i('game:isRunning', inst)
  },
  content: {
    search: (k: ContentKind, q: string, mc: string, l: string, off = 0): Promise<SearchHit[]> => i('content:search', k, q, mc, l, off),
    versions: (pid: string, k: ContentKind, mc: string, l: string): Promise<any[]> => i('content:versions', pid, k, mc, l),
    project: (pid: string): Promise<ProjectDetails> => i('content:project', pid),
    list: (id: string, k: ContentKind): Promise<InstalledEntry[]> => i('content:list', id, k),
    install: (id: string, k: ContentKind, pid: string, versionId?: string) => i('content:install', id, k, pid, versionId),
    toggle: (id: string, k: ContentKind, f: string, en: boolean) => i('content:toggle', id, k, f, en),
    remove: (id: string, k: ContentKind, f: string) => i('content:remove', id, k, f),
    updates: (id: string, k: ContentKind): Promise<string[]> => i('content:updates', id, k),
    updateAll: (id: string, k: ContentKind): Promise<number> => i('content:updateAll', id, k)
  },
  room: {
    state: (): Promise<RoomState | null> => i('room:state'),
    host: (port: number): Promise<RoomState> => i('room:host', port),
    join: (code: string): Promise<RoomState> => i('room:join', code),
    leave: () => i('room:leave')
  }
}
