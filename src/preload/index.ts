import { contextBridge, ipcRenderer } from 'electron'
import type { IpcInvokeMap, IpcEventMap } from '../shared/ipc'
import { INVOKE_CHANNELS, EVENT_CHANNELS } from '../shared/ipc'
import type { Result } from '../shared/types'

const api = {
  invoke<K extends keyof IpcInvokeMap>(
    ch: K,
    req: IpcInvokeMap[K]['req']
  ): Promise<Result<IpcInvokeMap[K]['res']>> {
    if (!(INVOKE_CHANNELS as readonly string[]).includes(ch)) {
      throw new Error(`blocked channel: ${ch}`)
    }
    return ipcRenderer.invoke(ch, req)
  },
  on<K extends keyof IpcEventMap>(ch: K, cb: (p: IpcEventMap[K]) => void): () => void {
    if (!(EVENT_CHANNELS as readonly string[]).includes(ch)) {
      throw new Error(`blocked channel: ${ch}`)
    }
    const h = (_e: Electron.IpcRendererEvent, p: IpcEventMap[K]): void => cb(p)
    ipcRenderer.on(ch, h)
    return () => {
      ipcRenderer.removeListener(ch, h)
    }
  }
}

contextBridge.exposeInMainWorld('noesis', api)

export type NoesisApi = typeof api
