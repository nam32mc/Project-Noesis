import type { IpcInvokeMap } from '@shared/ipc'
import type { AppError } from '@shared/types'

export class AppErr extends Error {
  constructor(public readonly info: AppError) {
    super(info.message)
  }
}

export async function ipc<K extends keyof IpcInvokeMap>(
  ch: K,
  req: IpcInvokeMap[K]['req']
): Promise<IpcInvokeMap[K]['res']> {
  const r = await window.noesis.invoke(ch, req)
  if (!r.ok) throw new AppErr(r.error)
  return r.data
}
