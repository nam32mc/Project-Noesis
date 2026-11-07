import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import type { z } from 'zod'
import type { IpcInvokeMap } from '@shared/ipc'
import type { Result, AppError } from '@shared/types'
import { toAppError } from '../ai/errors'
import { getProvider } from '../ai/client'

export function handle<K extends keyof IpcInvokeMap>(
  channel: K,
  schema: z.ZodType<IpcInvokeMap[K]['req']>,
  fn: (
    req: IpcInvokeMap[K]['req'],
    e: IpcMainInvokeEvent
  ) => Promise<IpcInvokeMap[K]['res']> | IpcInvokeMap[K]['res']
): void {
  ipcMain.handle(channel, async (e, raw): Promise<Result<IpcInvokeMap[K]['res']>> => {
    const parsed = schema.safeParse(raw)
    if (!parsed.success) {
      return {
        ok: false,
        error: { code: 'INVALID_INPUT', message: parsed.error.message } satisfies AppError
      }
    }
    try {
      return { ok: true, data: await fn(parsed.data, e) }
    } catch (err) {
      return { ok: false, error: toAppError(err, getProvider()) }
    }
  })
}
