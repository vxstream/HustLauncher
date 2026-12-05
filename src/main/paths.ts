import { app } from 'electron'
import { join } from 'path'
import { mkdirSync } from 'fs'

let _root: string | null = null

export function rootDir(): string {
  if (!_root) {
    _root = join(app.getPath('appData'), 'HustLauncher')
    mkdirSync(_root, { recursive: true })
  }
  return _root
}

export const P = {
  versions: () => join(rootDir(), 'versions'),
  libraries: () => join(rootDir(), 'libraries'),
  assets: () => join(rootDir(), 'assets'),
  runtime: () => join(rootDir(), 'runtime'),
  instances: () => join(rootDir(), 'instances'),
  cache: () => join(rootDir(), 'cache'),
  skins: () => join(rootDir(), 'skins'),
  tools: () => join(rootDir(), 'tools'),
  settings: () => join(rootDir(), 'settings.json'),
  accounts: () => join(rootDir(), 'accounts.json'),
  instancesDb: () => join(rootDir(), 'instances.json')
}
