import { z } from 'zod'

export const rawQuestionSchema = z.object({
  question: z.string().min(8),
  options: z.array(z.string().min(1)).length(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().min(5),
  ref: z.string().regex(/^C\d+$/)
})

export type RawQuestion = z.infer<typeof rawQuestionSchema>

export function parseQuizJson(text: string): RawQuestion[] {
  const cleaned = text
    .trim()
    .replace(/<think>[\s\S]*?<\/think>/gi, '') // model reasoning có thể nhét khối think vào JSON
    .replace(/<\/?think>/gi, '')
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
    const norm = r.data.options.map((o) => o.trim().toLowerCase())
    if (new Set(norm).size !== 4) continue // lựa chọn trùng nhau
    out.push(r.data)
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
