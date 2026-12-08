import { BrowserWindow } from 'electron'
import { z } from 'zod'
import type { Content } from '@google/genai'
import type { SideQuestionAnchor, SideQuestionEvent } from '@shared/types'
import { handle } from './register'
import {
  listSideQuestions,
  getSideQuestion,
  createSideQuestion,
  addSideQuestionMessage,
  deleteSideQuestion,
  type StoredSideQuestion
} from '../db/side-question-repo'
import { getChunksByPageRange } from '../db/chunk-repo'
import { getDb } from '../db/connection'
import { streamText } from '../ai/generate'
import { SIDE_QUESTION_SYSTEM } from '../ai/prompts'
import { AppException, toAppError } from '../ai/errors'
import { getProvider } from '../ai/client'

const sideQControllers = new Map<string, AbortController>()

const RectSchema = z.object({
  x: z.number(),
  y: z.number(),
  w: z.number(),
  h: z.number()
})

const AnchorSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('standalone'),
    fileId: z.string().optional(),
    fileName: z.string().optional(),
    page: z.number().int().min(1).optional()
  }),
  z.object({
    kind: z.literal('chat'),
    sessionId: z.string().min(1),
    messageId: z.string().min(1),
    quoteText: z.string().min(1),
    occurrence: z.number().int().min(0)
  }),
  z.object({
    kind: z.literal('pdf-text'),
    fileId: z.string().min(1),
    fileName: z.string().min(1),
    page: z.number().int().min(1),
    quoteText: z.string().min(1),
    rects: z.array(RectSchema).min(1)
  }),
  z.object({
    kind: z.literal('pdf-image'),
    fileId: z.string().min(1),
    fileName: z.string().min(1),
    page: z.number().int().min(1),
    rect: RectSchema,
    thumbBase64: z.string().optional()
  })
])

function sendSideQEvent(event: SideQuestionEvent): void {
  const windows = BrowserWindow.getAllWindows()
  if (windows.length > 0 && !windows[0].isDestroyed()) {
    windows[0].webContents.send('sideq:event', event)
  }
}

function buildAnchorContextText(anchor: SideQuestionAnchor): string {
  if (anchor.kind === 'chat') {
    return `[Đoạn trích từ câu trả lời trong Chat chính]:\n"${anchor.quoteText}"`
  }

  if (anchor.kind === 'pdf-text' || anchor.kind === 'pdf-image') {
    let pageSnippet = ''
    try {
      const chunks = getChunksByPageRange(getDb(), anchor.fileId, anchor.page, anchor.page, 2)
      if (chunks.length > 0) {
        pageSnippet = chunks
          .map((c) => c.content.slice(0, 700))
          .join('\n---\n')
      }
    } catch {
      // Tài liệu chưa index vẫn trả lời được dựa trên đoạn trích / ảnh
    }

    if (anchor.kind === 'pdf-text') {
      return (
        `[Tài liệu: "${anchor.fileName}" — Trang ${anchor.page}]\n` +
        `Đoạn được bôi đen: "${anchor.quoteText}"` +
        (pageSnippet ? `\n\nNgữ cảnh trang ${anchor.page}:\n${pageSnippet}` : '')
      )
    }

    return (
      `[Ảnh cắt từ tài liệu "${anchor.fileName}" — Trang ${anchor.page}]` +
      (pageSnippet ? `\n\nNgữ cảnh trang ${anchor.page}:\n${pageSnippet}` : '')
    )
  }

  if (anchor.fileName) {
    return `[Câu hỏi phụ độc lập — đang mở "${anchor.fileName}"${anchor.page ? ` (Trang ${anchor.page})` : ''}]`
  }
  return '[Câu hỏi phụ độc lập]'
}

function buildContents(thread: StoredSideQuestion): Content[] {
  const anchorText = buildAnchorContextText(thread.anchor)
  const imageMatch = thread.imageBase64?.match(/^data:image\/(png|jpeg|webp);base64,(.+)$/)

  return thread.messages.map((m, idx) => {
    if (m.role === 'assistant') {
      return { role: 'model', parts: [{ text: m.content }] }
    }

    if (idx === 0) {
      const parts: Content['parts'] = []
      if (imageMatch) {
        parts.push({
          inlineData: {
            mimeType: `image/${imageMatch[1]}`,
            data: imageMatch[2]
          }
        })
      }
      parts.push({ text: `${anchorText}\n\nCâu hỏi của người dùng: ${m.content}` })
      return { role: 'user', parts }
    }

    return { role: 'user', parts: [{ text: m.content }] }
  })
}

async function runSideQuestionGeneration(threadId: string, signal: AbortSignal): Promise<void> {
  try {
    const thread = getSideQuestion(threadId)
    if (!thread) {
      throw new AppException('NOT_FOUND', `Không tìm thấy Side Question: ${threadId}`)
    }

    const contents = buildContents(thread)
    const fullText = await streamText(
      {
        system: SIDE_QUESTION_SYSTEM,
        contents,
        temperature: 0.2
      },
      (token) => {
        sendSideQEvent({ threadId, type: 'token', text: token })
      },
      signal
    )

    if (signal.aborted) return

    const saved = addSideQuestionMessage({
      threadId,
      role: 'assistant',
      content: fullText
    })
    sendSideQEvent({ threadId, type: 'done', message: saved })
  } catch (err) {
    if (signal.aborted) return
    sendSideQEvent({
      threadId,
      type: 'error',
      error: toAppError(err, getProvider())
    })
  } finally {
    sideQControllers.delete(threadId)
  }
}

export function registerSideQuestionIpc(): void {
  handle(
    'sideq:list',
    z.object({ workspaceId: z.string().min(1) }),
    async (req) => listSideQuestions(req.workspaceId)
  )

  handle(
    'sideq:create',
    z.object({
      workspaceId: z.string().min(1),
      anchor: AnchorSchema,
      question: z.string().min(1).max(4000),
      imageBase64: z
        .string()
        .refine((s) => s.startsWith('data:image/'), 'Ảnh không đúng định dạng data:image/')
        .refine((s) => s.length < 8_000_000, 'Ảnh vượt quá giới hạn 8MB')
        .optional()
    }),
    async (req) => {
      const thread = createSideQuestion({
        workspaceId: req.workspaceId,
        anchor: req.anchor,
        question: req.question.trim(),
        imageBase64: req.imageBase64
      })

      sideQControllers.get(thread.id)?.abort()
      const controller = new AbortController()
      sideQControllers.set(thread.id, controller)
      void runSideQuestionGeneration(thread.id, controller.signal)

      return thread
    }
  )

  handle(
    'sideq:reply',
    z.object({
      threadId: z.string().min(1),
      question: z.string().min(1).max(4000)
    }),
    async (req) => {
      const existing = getSideQuestion(req.threadId)
      if (!existing) {
        throw new AppException('NOT_FOUND', `Không tìm thấy Side Question: ${req.threadId}`)
      }

      addSideQuestionMessage({
        threadId: req.threadId,
        role: 'user',
        content: req.question.trim()
      })

      sideQControllers.get(req.threadId)?.abort()
      const controller = new AbortController()
      sideQControllers.set(req.threadId, controller)
      void runSideQuestionGeneration(req.threadId, controller.signal)

      return { ok: true as const }
    }
  )

  handle(
    'sideq:delete',
    z.object({ threadId: z.string().min(1) }),
    async (req) => {
      sideQControllers.get(req.threadId)?.abort()
      sideQControllers.delete(req.threadId)
      deleteSideQuestion(req.threadId)
    }
  )
}
