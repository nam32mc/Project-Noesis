import { BrowserWindow } from 'electron'
import { randomUUID } from 'crypto'
import { z } from 'zod'
import { handle } from './register'
import {
  createSession,
  listSessions,
  deleteSession,
  getMessages,
  addMessage,
  getSessionById,
  setTitleIfEmpty,
  getRecent
} from '../db/chat-repo'
import { runRag } from '../rag/rag-pipeline'
import { AppException, toAppError } from '../ai/errors'
import { getProvider, getModelNames } from '../ai/client'
import { logger } from '../logger'
import { HISTORY_MESSAGES } from '@shared/constants'

export const chatControllers = new Map<string, AbortController>()

export function registerChatIpc(): void {
  handle(
    'chat:listSessions',
    z.object({
      workspaceId: z.string().min(1)
    }),
    async (req) => {
      return listSessions(req.workspaceId)
    }
  )

  handle(
    'chat:createSession',
    z.object({
      workspaceId: z.string().min(1)
    }),
    async (req) => {
      return createSession(req.workspaceId)
    }
  )

  handle(
    'chat:deleteSession',
    z.object({
      sessionId: z.string().min(1)
    }),
    async (req) => {
      deleteSession(req.sessionId)
    }
  )

  handle(
    'chat:getMessages',
    z.object({
      sessionId: z.string().min(1)
    }),
    async (req) => {
      return getMessages(req.sessionId)
    }
  )

  handle(
    'chat:send',
    z.object({
      sessionId: z.string().min(1),
      text: z.string().min(1),
      mode: z.enum(['rag', 'socratic', 'visual']),
      depth: z.enum(['concise', 'balanced', 'detailed']).optional(),
      scope: z.enum(['workspace', 'active_file']).optional(),
      reveal: z.boolean().optional(),
      activeContext: z
        .object({
          fileId: z.string().optional(),
          fileName: z.string().optional(),
          page: z.number().int().min(1).optional(),
          lessonId: z.string().optional(),
          lessonTitle: z.string().optional()
        })
        .optional()
    }),
    async (req) => {
      const session = getSessionById(req.sessionId)
      if (!session) {
        throw new AppException('NOT_FOUND', `Không tìm thấy phiên trò chuyện: ${req.sessionId}`)
      }

      const requestId = randomUUID()
      // Lấy lịch sử hội thoại trước khi thêm tin nhắn mới của người dùng
      const history = getRecent(req.sessionId, HISTORY_MESSAGES)

      // Lưu tin nhắn user và cập nhật tiêu đề phiên nếu đang mặc định
      addMessage({
        sessionId: req.sessionId,
        role: 'user',
        content: req.text,
        sources: [],
        mode: req.mode,
        imageThumb: null
      })
      setTitleIfEmpty(req.sessionId, req.text)

      const controller = new AbortController()
      chatControllers.set(requestId, controller)

      // Chạy luồng RAG bất đồng bộ và trả ngay requestId
      void runRag(
        {
          requestId,
          sessionId: req.sessionId,
          workspaceId: session.workspaceId,
          text: req.text,
          mode: req.mode,
          depth: req.depth ?? 'detailed',
          scope: req.scope ?? 'workspace',
          reveal: !!req.reveal,
          activeContext: req.activeContext,
          history
        },
        (event) => {
          const windows = BrowserWindow.getAllWindows()
          if (windows.length > 0 && !windows[0].isDestroyed()) {
            windows[0].webContents.send('chat:event', event)
          }
        },
        controller.signal
      )
        .catch((err) => {
          logger.error(
            `Lỗi trong luồng chat (sessionId: ${req.sessionId}, model: ${getModelNames().llm}): ${err instanceof Error ? err.message : String(err)}`,
            err
          )
          const appErr = toAppError(err, getProvider())
          const windows = BrowserWindow.getAllWindows()
          if (windows.length > 0 && !windows[0].isDestroyed()) {
            windows[0].webContents.send('chat:event', {
              requestId,
              type: 'error',
              error: appErr
            })
          }
        })
        .finally(() => {
          chatControllers.delete(requestId)
        })

      return { requestId }
    }
  )

  handle(
    'chat:cancel',
    z.object({
      requestId: z.string().min(1)
    }),
    async (req) => {
      const controller = chatControllers.get(req.requestId)
      if (controller) {
        controller.abort()
        chatControllers.delete(req.requestId)
      }
    }
  )
}
