import { BrowserWindow } from 'electron'
import { z } from 'zod'
import { handle } from './register'
import { runEval } from '../eval/run-eval'

export function registerEvalIpc(): void {
  handle(
    'eval:run',
    z.object({
      workspaceId: z.string().min(1),
      modes: z.array(z.enum(['bm25', 'vector', 'hybrid'])).min(1),
      withRerank: z.boolean(),
      withGeneration: z.boolean(),
      limit: z.number().int().positive().optional()
    }),
    async (req) => {
      const win = BrowserWindow.getAllWindows()[0]
      return await runEval(req, (p) => {
        if (win && !win.isDestroyed()) {
          win.webContents.send('eval:progress', p)
        }
      })
    }
  )
}
