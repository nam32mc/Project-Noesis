import type { ActiveViewerContext, ChatMessage } from '@shared/types'
import { generateOnce } from './generate'
import { CONDENSE_SYSTEM } from './prompts'
import { summarizeForCondense } from '../core/rag-helpers'

const CONTEXT_REF_RE =
  /(?<![\p{L}\p{N}])(nó|đó|này|trên|vừa rồi|tiếp|thêm|còn|sao vậy|như vậy|phần này|công thức đó|công thức này|ví dụ khác|ý trên|câu trên|đoạn trên|mục \d+|phần \d+|bước \d+|it|this|that|above|previous|more)(?![\p{L}\p{N}])/iu

export function needsCondense(text: string): boolean {
  const trimmed = text.trim()
  return trimmed.length < 36 || CONTEXT_REF_RE.test(trimmed)
}

export async function condenseQuestion(
  history: ChatMessage[],
  text: string,
  signal?: AbortSignal,
  activeContext?: ActiveViewerContext
): Promise<string> {
  if (history.length === 0 || !needsCondense(text)) return text

  const recent = history.slice(-4)
  const historyText = recent
    .map((m) =>
      m.role === 'user'
        ? `Người dùng: ${summarizeForCondense(m.content, 350)}`
        : `Trợ lý: ${summarizeForCondense(m.content, 900)}`
    )
    .join('\n')

  const contextNote = activeContext?.fileName
    ? `\nTÀI LIỆU ĐANG MỞ: "${activeContext.fileName}"${activeContext.page ? ` (trang ${activeContext.page})` : ''}\n`
    : '\n'

  const userPrompt = `LỊCH SỬ:\n${historyText}${contextNote}\nCÂU HỎI CUỐI: ${text}`

  try {
    const res = await generateOnce(
      {
        system: CONDENSE_SYSTEM,
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        temperature: 0,
        disableThinking: true
      },
      signal
    )

    const trimmed = res.trim()
    if (!trimmed || trimmed.length > 250 || trimmed.includes('\n\n') || /\[C\d+\]/.test(trimmed)) {
      return text
    }
    return trimmed
  } catch {
    // Không throw lỗi khi condense thất bại, tự động dùng câu hỏi gốc
    return text
  }
}
