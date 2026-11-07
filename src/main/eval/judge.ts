import { z } from 'zod'
import type { Content } from '@google/genai'
import { generateOnce } from '../ai/generate'
import { AppException } from '../ai/errors'

// LLM-judge kiểu RAGAS (plan W10-T3, prompt docs/03 mục 8). Temperature 0, JSON.
// Mỗi hàm thử tối đa 2 lần (lỗi parse hoặc SAI SỐ LƯỢNG phần tử); vẫn sai → throw,
// phía run-eval bỏ metric đó của câu và đếm vào `skipped`.

const claimsSchema = z.object({ claims: z.array(z.string()) })
const verdictsSchema = z.object({ verdicts: z.array(z.boolean()) })
const questionsSchema = z.object({ questions: z.array(z.string()) })
const relevantSchema = z.object({ relevant: z.array(z.boolean()) })
const supportedSchema = z.object({ supported: z.array(z.boolean()) })

function parseLooseJson(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  return JSON.parse(cleaned)
}

async function ask<T>(
  schema: z.ZodType<T>,
  system: string,
  user: string,
  check: (parsed: T) => boolean,
  signal?: AbortSignal
): Promise<T> {
  let lastErr: unknown = null
  for (let attempt = 0; attempt < 2; attempt++) {
    const contents: Content[] = [{ role: 'user', parts: [{ text: user }] }]
    const text = await generateOnce(
      { system, contents, json: true, temperature: 0 },
      signal
    )
    try {
      const parsed = schema.parse(parseLooseJson(text))
      if (check(parsed)) return parsed
      lastErr = new Error('Judge trả về sai số lượng phần tử')
    } catch (e) {
      lastErr = e
    }
  }
  throw new AppException('API_ERROR', `Judge thất bại: ${String(lastErr)}`)
}

export async function extractClaims(answer: string, signal?: AbortSignal): Promise<string[]> {
  const r = await ask(
    claimsSchema,
    'Tách câu trả lời thành các mệnh đề thông tin độc lập, ngắn gọn (bỏ mã [Cn]). JSON: {"claims":["..."]}',
    `CÂU TRẢ LỜI:\n${answer}`,
    (p) => p.claims.length > 0,
    signal
  )
  return r.claims
}

export async function verifyClaims(
  contextBlock: string,
  claims: string[],
  signal?: AbortSignal
): Promise<boolean[]> {
  const r = await ask(
    verdictsSchema,
    'Với mỗi mệnh đề, cho biết mệnh đề có được ngữ cảnh ủng hộ trực tiếp không. JSON: {"verdicts":[true,false,...]} (đúng thứ tự, đủ số lượng).',
    `NGỮ CẢNH:\n${contextBlock}\n\nCÁC MỆNH ĐỀ:\n${claims.map((c, i) => `${i + 1}. ${c}`).join('\n')}`,
    (p) => p.verdicts.length === claims.length,
    signal
  )
  return r.verdicts
}

export async function genQuestions(answer: string, signal?: AbortSignal): Promise<string[]> {
  const r = await ask(
    questionsSchema,
    'Từ câu trả lời sau, viết 3 câu hỏi mà câu trả lời này sẽ phù hợp để trả lời. JSON: {"questions":["...","...","..."]}',
    `CÂU TRẢ LỜI:\n${answer}`,
    (p) => p.questions.length === 3,
    signal
  )
  return r.questions
}

export async function ctxRelevance(
  question: string,
  groundTruth: string,
  contexts: string[],
  signal?: AbortSignal
): Promise<boolean[]> {
  const r = await ask(
    relevantSchema,
    'Với mỗi đoạn dưới đây, cho biết đoạn có chứa thông tin hữu ích để suy ra đáp án chuẩn không. JSON: {"relevant":[true,false,...]} (đúng thứ tự, đủ số lượng).',
    `CÂU HỎI: ${question}\nĐÁP ÁN CHUẨN: ${groundTruth}\n\nCÁC ĐOẠN:\n${contexts
      .map((c, i) => `[${i + 1}] ${c}`)
      .join('\n')}`,
    (p) => p.relevant.length === contexts.length,
    signal
  )
  return r.relevant
}

export async function recallSupported(
  contextBlock: string,
  sentences: string[],
  signal?: AbortSignal
): Promise<boolean[]> {
  const r = await ask(
    supportedSchema,
    'Với mỗi câu, cho biết có thể suy ra từ ngữ cảnh không. JSON: {"supported":[true,...]} (đúng thứ tự, đủ số lượng).',
    `NGỮ CẢNH:\n${contextBlock}\n\nCÁC CÂU TRONG ĐÁP ÁN CHUẨN:\n${sentences
      .map((s, i) => `${i + 1}. ${s}`)
      .join('\n')}`,
    (p) => p.supported.length === sentences.length,
    signal
  )
  return r.supported
}
