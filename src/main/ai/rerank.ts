import { z } from 'zod'
import type { Content } from '@google/genai'
import { generateOnce } from './generate'
import { applyRanking } from '../core/apply-ranking'
import { getMeta } from '../db/meta-repo'
import type { ChunkRow } from '../db/chunk-repo'
import { logger } from '../logger'

// Rerank tuỳ chọn, mặc định TẮT (plan W10-T1). Meta 'rerank_enabled' = '1' | '0'.
export function isRerankEnabled(): boolean {
  try {
    return getMeta('rerank_enabled') === '1'
  } catch {
    return false
  }
}

const rankingSchema = z.object({ ranking: z.array(z.number().int()) })

const RERANK_SYSTEM =
  'Bạn xếp hạng độ liên quan giữa câu hỏi và các đoạn tài liệu. Trả về DUY NHẤT JSON: {"ranking":[số thứ tự đoạn, từ liên quan nhất đến ít nhất]}. Bao gồm mọi đoạn.'

function parseLooseJson(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  return JSON.parse(cleaned)
}

// Đi qua generateOnce → tự đúng provider (Gemini hoặc LM Studio). Mọi lỗi → trả rows nguyên.
export async function llmRerank(
  query: string,
  rows: ChunkRow[],
  signal?: AbortSignal
): Promise<ChunkRow[]> {
  if (rows.length < 2) return rows
  try {
    const user =
      `CÂU HỎI: ${query}\n\nĐOẠN:\n` +
      rows.map((r, i) => `[${i + 1}] ${r.content.slice(0, 300)}`).join('\n')
    const contents: Content[] = [{ role: 'user', parts: [{ text: user }] }]
    const text = await generateOnce(
      { system: RERANK_SYSTEM, contents, json: true, temperature: 0, disableThinking: true },
      signal
    )
    const { ranking } = rankingSchema.parse(parseLooseJson(text))
    const order = applyRanking(rows.length, ranking)
    return order.map((i) => rows[i])
  } catch (e) {
    logger.warn('Rerank thất bại, giữ thứ tự RRF gốc', e)
    return rows
  }
}
