import { BrowserWindow } from 'electron'
import { randomUUID } from 'crypto'
import { z } from 'zod'
import type { Content } from '@google/genai'
import type { ChatEvent } from '@shared/types'
import { handle } from './register'
import { getSessionById, addMessage, setTitleIfEmpty } from '../db/chat-repo'
import { streamText } from '../ai/generate'
import { SNAPSHOT_SYSTEM } from '../ai/prompts'
import { AppException, toAppError } from '../ai/errors'
import { getProvider } from '../ai/client'
import { chatControllers } from './chat'

export function registerSnapshotIpc(): void {
  handle(
    'snapshot:ask',
    z
      .object({
        sessionId: z.string().min(1),
        imageBase64: z
          .string()
          .refine(
            (s) => s.startsWith('data:image/png;base64,'),
            'Ảnh phải có định dạng data:image/png;base64,'
          )
          .refine((s) => s.length < 8_000_000, 'Ảnh vượt quá dung lượng tối đa 8MB'),
        action: z.enum(['explain', 'latex', 'quiz', 'custom']),
        question: z.string().optional(),
        thumbBase64: z
          .string()
          .refine(
            (s) => s.startsWith('data:image/jpeg;base64,'),
            'Ảnh thu nhỏ phải là data:image/jpeg;base64,'
          )
          .refine((s) => s.length <= 100_000, 'Ảnh thu nhỏ không được vượt quá 100KB')
          .optional()
      })
      .refine(
        (data) =>
          data.action !== 'custom' ||
          (typeof data.question === 'string' && data.question.trim().length > 0),
        { message: 'Vui lòng nhập câu hỏi khi chọn tác vụ tuỳ chỉnh', path: ['question'] }
      ),
    async (req) => {
      const session = getSessionById(req.sessionId)
      if (!session) {
        throw new AppException('NOT_FOUND', `Không tìm thấy phiên trò chuyện: ${req.sessionId}`)
      }

      // Xác định nội dung hiển thị của tin nhắn user
      let userDisplayContent = ''
      let promptText = ''

      if (req.action === 'explain') {
        userDisplayContent = '📷 Giải thích vùng đã chọn'
        promptText =
          'Giải thích chi tiết nội dung trong ảnh: ý nghĩa, ký hiệu, và cách dùng. Nếu là công thức/định lý, nêu điều kiện áp dụng.'
      } else if (req.action === 'latex') {
        userDisplayContent = '📷 Trích LaTeX'
        promptText =
          'Chép lại CHÍNH XÁC nội dung trong ảnh thành LaTeX, đặt trong khối ```latex. Sau đó giải thích ngắn 2-3 câu. Không thêm nội dung không có trong ảnh.'
      } else if (req.action === 'quiz') {
        userDisplayContent = '📷 Tạo câu hỏi'
        promptText =
          'Dựa vào nội dung trong ảnh, tạo 3 câu hỏi trắc nghiệm 4 lựa chọn (A-D) bằng tiếng Việt, ghi đáp án đúng và giải thích ngắn sau mỗi câu.'
      } else {
        userDisplayContent = req.question!.trim()
        promptText = `${req.question!.trim()}\nHãy trả lời dựa trên ảnh.`
      }

      // 1. Lưu tin nhắn người dùng vào DB
      addMessage({
        sessionId: req.sessionId,
        role: 'user',
        content: userDisplayContent,
        sources: [],
        mode: 'snapshot',
        imageThumb: req.thumbBase64 ?? null
      })
      setTitleIfEmpty(req.sessionId, userDisplayContent)

      const requestId = randomUUID()
      const controller = new AbortController()
      chatControllers.set(requestId, controller)

      const base64Data = req.imageBase64.replace(/^data:image\/png;base64,/, '')
      const contents: Content[] = [
        {
          role: 'user',
          parts: [{ inlineData: { mimeType: 'image/png', data: base64Data } }, { text: promptText }]
        }
      ]

      // 2. Chạy streaming bất đồng bộ
      void (async () => {
        try {
          // Thông báo sources rỗng ngay từ đầu
          const windows = BrowserWindow.getAllWindows()
          const sendEvent = (event: ChatEvent): void => {
            if (windows.length > 0 && !windows[0].isDestroyed()) {
              windows[0].webContents.send('chat:event', event)
            }
          }

          sendEvent({
            requestId,
            type: 'sources',
            sources: []
          })

          const fullText = await streamText(
            {
              system: SNAPSHOT_SYSTEM,
              contents,
              temperature: 0.2
            },
            (token) => {
              sendEvent({
                requestId,
                type: 'token',
                text: token
              })
            },
            controller.signal
          )

          // Lưu tin nhắn assistant vào DB
          const assistantMsg = addMessage({
            sessionId: req.sessionId,
            role: 'assistant',
            content: fullText,
            sources: [],
            mode: 'snapshot',
            imageThumb: null
          })

          sendEvent({
            requestId,
            type: 'done',
            messageId: assistantMsg.id,
            finalText: fullText
          })
        } catch (err) {
          const appErr = toAppError(err, getProvider())
          const windows = BrowserWindow.getAllWindows()
          if (windows.length > 0 && !windows[0].isDestroyed()) {
            windows[0].webContents.send('chat:event', {
              requestId,
              type: 'error',
              error: appErr
            })
          }
        } finally {
          chatControllers.delete(requestId)
        }
      })()

      return { requestId }
    }
  )
}
