import type { ChatMessage } from '@shared/types'
import { generateOnce } from './generate'
import { CONDENSE_SYSTEM } from './prompts'
import { stripThinking } from '../core/think-filter'

const CONTEXT_REF_RE =
  /(?<![\p{L}\p{N}])(nó|đó|này|trên|vừa rồi|tiếp|thêm|còn|sao vậy|như vậy|phần này|công thức đó|công thức này|ví dụ khác|ý trên|câu trên|đoạn trên|it|this|that|above|previous|more)(?![\p{L}\p{N}])/iu

export function needsCondense(text: string): boolean {
  const trimmed = text.trim()
  return trimmed.length < 28 || CONTEXT_REF_RE.test(trimmed)
}

export async function condenseQuestion(
  history: ChatMessage[],
  text: string,
  signal?: AbortSignal
): Promise<string> {
  if (history.length === 0 || !needsCondense(text)) return text

  const recent = history.slice(-3)
  const historyText = recent
    .map(
      (m) =>
        `${m.role === 'user' ? 'Người dùng' : 'Trợ lý'}: ${stripThinking(m.content).slice(0, 300)}`
    )
    .join('\n')

  const userPrompt = `LỊCH SỬ:\n${historyText}\n\nCÂU HỎI CUỐI: ${text}`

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
