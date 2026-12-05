import { contextBridge, ipcRenderer } from 'electron'

const invoke = async (ch: string, ...args: any[]): Promise<any> => {
  const r = await ipcRenderer.invoke(ch, ...args)
  if (!r.ok) throw new Error(r.error)
  return r.data
}

const on = (ch: string, cb: (d: any) => void): (() => void) => {
  const fn = (_: unknown, d: any): void => cb(d)
  ipcRenderer.on(ch, fn)
  return () => ipcRenderer.removeListener(ch, fn)
}

const api = {
  invoke,
  on,
  win: {
    minimize: () => ipcRenderer.send('win:minimize'),
    maximize: () => ipcRenderer.send('win:maximize'),
    close: () => ipcRenderer.send('win:close')
  }
}

contextBridge.exposeInMainWorld('hust', api)

export type HustApi = typeof api
