import { z } from 'zod'
import { stripThinking } from './think-filter'

export const rawQuestionSchema = z.object({
  question: z.string().min(8),
  options: z.array(z.string().min(1)).length(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().min(5),
  ref: z.string().regex(/^C\d+$/)
})

export type RawQuestion = z.infer<typeof rawQuestionSchema>

const LEADING_CHUNK_REF_RE =
  /^(?:theo|dựa\s+(?:vào|theo)|trong|từ)\s+(?:đoạn(?:\s+tài\s+liệu)?|tài\s+liệu|nguồn|phân\s+đoạn)\s*\[?C\d+\]?\s*[,.:–—-]?\s*/iu
const PAREN_CHUNK_REF_RE = /\s*\((?:theo\s+)?(?:đoạn(?:\s+tài\s+liệu)?\s*)?\[?C\d+\]?\)/giu
const BRACKET_CHUNK_REF_RE = /\s*\[C\d+\]/g
const INLINE_CHUNK_REF_RE =
  /(?<![\p{L}\p{N}])(?:đoạn\s+tài\s+liệu|phân\s+đoạn|đoạn|tài\s+liệu|nguồn)\s+\[?C\d+\]?(?![\p{L}\p{N}])/giu

export function sanitizeQuizText(s: string): string {
  let out = s.trim()
  const hadLeading = LEADING_CHUNK_REF_RE.test(out)
  out = out.replace(LEADING_CHUNK_REF_RE, '')
  out = out.replace(PAREN_CHUNK_REF_RE, '')
  out = out.replace(BRACKET_CHUNK_REF_RE, '')
  out = out.replace(INLINE_CHUNK_REF_RE, (match, offset: number) =>
    offset === 0 && /^[ĐTN]/.test(match) ? 'Tài liệu' : 'tài liệu'
  )
  out = out.replace(/\s{2,}/g, ' ').replace(/\s+([,.;:?!])/g, '$1').trim()
  if (hadLeading) {
    out = out.replace(/^\p{Ll}/u, (ch) => ch.toUpperCase())
  }
  return out
}

export function parseQuizJson(text: string): RawQuestion[] {
  const cleaned = stripThinking(text)
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
  const data: unknown = JSON.parse(cleaned) // ném lỗi nếu không phải JSON
  const arr =
    typeof data === 'object' &&
    data !== null &&
    'questions' in data &&
    Array.isArray((data as { questions: unknown }).questions)
      ? (data as { questions: unknown[] }).questions
      : []

  const out: RawQuestion[] = []
  for (const q of arr) {
    const r = rawQuestionSchema.safeParse(q)
    if (!r.success) continue // bỏ câu hỏng, giữ câu tốt
    const sanitized: RawQuestion = {
      ...r.data,
      question: sanitizeQuizText(r.data.question),
      options: r.data.options.map((o) => sanitizeQuizText(o)),
      explanation: sanitizeQuizText(r.data.explanation)
    }
    const rechecked = rawQuestionSchema.safeParse(sanitized)
    if (!rechecked.success) continue
    const norm = rechecked.data.options.map((o) => o.trim().toLowerCase())
    if (new Set(norm).size !== 4) continue // lựa chọn trùng nhau
    out.push(rechecked.data)
  }
  return out
}

export function shuffleOptions(
  q: RawQuestion,
  rnd: () => number = Math.random
): { options: string[]; correctIndex: number } {
  const idx = [0, 1, 2, 3]
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[idx[i], idx[j]] = [idx[j], idx[i]]
  }
  return {
    options: idx.map((i) => q.options[i]),
    correctIndex: idx.indexOf(q.correctIndex)
  }
}
