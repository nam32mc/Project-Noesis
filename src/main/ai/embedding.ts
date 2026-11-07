import { EMBEDDING_DIM, EMBED_BATCH } from '@shared/constants'
import {
  getAi,
  getModelNames,
  getProvider,
  getLocalUrl,
  getOpenRouterUrl,
  getOpenRouterKey
} from './client'
import { withRetry } from '../core/retry'
import { l2normalize } from '../core/vec-math'
import { AppException } from './errors'

export type EmbedTask = 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY' | 'SEMANTIC_SIMILARITY'

interface OpenAiEmbeddingResponse {
  data?: {
    embedding: number[]
    index: number
  }[]
  error?: {
    message?: string
  }
}

async function embedOpenAiCompatible(
  provider: 'local' | 'openrouter',
  texts: string[],
  signal?: AbortSignal
): Promise<Float32Array[]> {
  const { embedding } = getModelNames()
  const isOR = provider === 'openrouter'
  const baseUrl = isOR ? getOpenRouterUrl() : getLocalUrl()
  const providerName = isOR ? 'OpenRouter' : 'Local API'
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (isOR) {
    headers['Authorization'] = `Bearer ${getOpenRouterKey()}`
  }

  const res = await withRetry(
    async () => {
      const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/embeddings`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: embedding,
          input: texts,
          ...(isOR ? { dimensions: EMBEDDING_DIM } : {})
        }),
        signal
      })

      if (!response.ok) {
        const text = await response.text()
        const err = new Error(`${providerName} embedding thất bại: ${response.status} - ${text}`)
        ;(err as unknown as { status: number }).status = response.status
        throw err
      }

      return (await response.json()) as OpenAiEmbeddingResponse
    },
    undefined,
    signal
  )

  if (res.error?.message) {
    throw new AppException('API_ERROR', res.error.message)
  }

  if (!res.data || res.data.length !== texts.length) {
    throw new AppException(
      'API_ERROR',
      `${providerName} embedding trả về ${res.data?.length ?? 0} vectors, yêu cầu ${texts.length}`
    )
  }

  // Sắp xếp theo index nếu có
  res.data.sort((a, b) => a.index - b.index)

  // Chặn sớm model sai chiều — nếu không, vector ghi vào bảng vec0 FLOAT[768] sẽ lỗi
  for (const item of res.data) {
    if (item.embedding.length !== EMBEDDING_DIM) {
      throw new AppException(
        'API_ERROR',
        `Model embedding "${embedding}" trả về ${item.embedding.length} chiều, cần ${EMBEDDING_DIM} (gợi ý: text-embedding-nomic-embed-text-v1.5 hoặc openai/text-embedding-3-small). Đổi model trong Cài đặt rồi index lại.`
      )
    }
  }

  return res.data.map((item) => l2normalize(item.embedding))
}

async function embedOneGemini(
  text: string,
  task: EmbedTask,
  signal?: AbortSignal
): Promise<Float32Array> {
  const { embedding } = getModelNames()
  const res = await withRetry(
    () =>
      getAi().models.embedContent({
        model: embedding,
        contents: text,
        config: { taskType: task, outputDimensionality: EMBEDDING_DIM }
      }),
    undefined,
    signal
  )

  const v = res.embeddings?.[0]?.values
  if (!v || v.length !== EMBEDDING_DIM) {
    throw new Error(`Embedding trả về dim=${v?.length}, cần ${EMBEDDING_DIM}`)
  }

  return l2normalize(v)
}

export async function embedTexts(
  texts: string[],
  task: EmbedTask,
  signal?: AbortSignal
): Promise<Float32Array[]> {
  if (texts.length === 0) return []

  const provider = getProvider()
  if (provider === 'local' || provider === 'openrouter') {
    return await embedOpenAiCompatible(provider, texts, signal)
  }

  const out: Float32Array[] = []
  for (let i = 0; i < texts.length; i += EMBED_BATCH) {
    const batch = texts.slice(i, i + EMBED_BATCH)
    const { embedding } = getModelNames()

    try {
      const res = await withRetry(
        () =>
          getAi().models.embedContent({
            model: embedding,
            contents: batch,
            config: { taskType: task, outputDimensionality: EMBEDDING_DIM }
          }),
        undefined,
        signal
      )

      const vs = res.embeddings ?? []
      if (
        vs.length === batch.length &&
        vs.every((v) => v.values && v.values.length === EMBEDDING_DIM)
      ) {
        for (const v of vs) {
          out.push(l2normalize(v.values as number[]))
        }
      } else {
        // Fallback gửi từng text nếu API gộp/trả sai số lượng
        for (const t of batch) {
          out.push(await embedOneGemini(t, task, signal))
        }
      }
    } catch {
      // Fallback khi batch thất bại
      for (const t of batch) {
        out.push(await embedOneGemini(t, task, signal))
      }
    }
  }

  return out
}

export async function embedQuery(q: string, signal?: AbortSignal): Promise<Float32Array> {
  const provider = getProvider()
  if (provider === 'local' || provider === 'openrouter') {
    const results = await embedOpenAiCompatible(provider, [q], signal)
    return results[0]
  }

  return await embedOneGemini(q, 'RETRIEVAL_QUERY', signal)
}
