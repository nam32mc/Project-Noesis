import { BrowserWindow } from 'electron'
import { z } from 'zod'
import { handle } from './register'
import { indexWorkspace } from '../indexing/indexer'
import { AppException } from '../ai/errors'
import type { IndexProgress } from '@shared/types'

const runningIndexers = new Map<string, AbortController>()

function emitProgress(progress: IndexProgress): void {
  const windows = BrowserWindow.getAllWindows()
  if (windows.length > 0 && !windows[0].isDestroyed()) {
    windows[0].webContents.send('index:progress', progress)
  }
}

export function registerIndexingIpc(): void {
  handle(
    'index:start',
    z.object({
      workspaceId: z.string().min(1),
      force: z.boolean().optional()
    }),
    async (req) => {
      if (runningIndexers.has(req.workspaceId)) {
        throw new AppException('INVALID_INPUT', 'Thư mục đang trong quá trình lập chỉ mục.')
      }

      const controller = new AbortController()
      runningIndexers.set(req.workspaceId, controller)

      // Chạy nền không await để trả ngay kết quả cho UI
      void (async () => {
        try {
          await indexWorkspace(
            req.workspaceId,
            { force: !!req.force },
            (progress) => {
              emitProgress(progress)
            },
            controller.signal
          )
        } catch {
          // Lỗi đã được emit trong indexWorkspace
        } finally {
          runningIndexers.delete(req.workspaceId)
        }
      })()
    }
  )

  handle(
    'index:cancel',
    z.object({
      workspaceId: z.string().min(1)
    }),
    async (req) => {
      const controller = runningIndexers.get(req.workspaceId)
      if (controller) {
        controller.abort()
        runningIndexers.delete(req.workspaceId)
      }
    }
  )
}
