import type { HustApi } from '../../preload'

declare global {
  interface Window {
    hust: HustApi
  }
}

export {}
