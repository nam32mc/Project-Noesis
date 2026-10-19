import type { ChatMessage } from '@shared/types'
import { generateOnce } from './generate'
import { CONDENSE_SYSTEM } from './prompts'

export async function condenseQuestion(
  history: ChatMessage[],
  text: string,
  signal?: AbortSignal
): Promise<string> {
  if (history.length === 0) return text

  const recent = history.slice(-3)
  const historyText = recent
    .map((m) => `${m.role === 'user' ? 'Người dùng' : 'Trợ lý'}: ${m.content.slice(0, 300)}`)
    .join('\n')

  const userPrompt = `LỊCH SỬ:\n${historyText}\n\nCÂU HỎI CUỐI: ${text}`

  try {
    const res = await generateOnce(
      {
        system: CONDENSE_SYSTEM,
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        temperature: 0
      },
      signal
    )

    const trimmed = res.trim()
    if (!trimmed || trimmed.length > 400) {
      return text
    }
    return trimmed
  } catch {
    // Không throw lỗi khi condense thất bại, tự động dùng câu hỏi gốc
    return text
  }
}
