import { EMBEDDING_DIM, EMBED_BATCH } from '@shared/constants'
import { getAi, getModelNames, getProvider, getLocalUrl } from './client'
import { withRetry } from '../core/retry'
import { l2normalize } from '../core/vec-math'
import { AppException } from './errors'

export type EmbedTask = 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY' | 'SEMANTIC_SIMILARITY'

interface LocalEmbeddingResponse {
  data?: {
    embedding: number[]
    index: number
  }[]
  error?: {
    message?: string
  }
}

async function embedLocal(texts: string[], signal?: AbortSignal): Promise<Float32Array[]> {
  const localUrl = getLocalUrl()
  const { embedding } = getModelNames()

  const res = await withRetry(
    async () => {
      const response = await fetch(`${localUrl.replace(/\/+$/, '')}/embeddings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: embedding,
          input: texts
        }),
        signal
      })

      if (!response.ok) {
        const text = await response.text()
        const err = new Error(`Local API embedding thất bại: ${response.status} - ${text}`)
        ;(err as unknown as { status: number }).status = response.status
        throw err
      }

      return (await response.json()) as LocalEmbeddingResponse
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
      `Local embedding trả về ${res.data?.length ?? 0} vectors, yêu cầu ${texts.length}`
    )
  }

  // Sắp xếp theo index nếu có
  res.data.sort((a, b) => a.index - b.index)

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
  if (provider === 'local') {
    return await embedLocal(texts, signal)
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
  if (provider === 'local') {
    const results = await embedLocal([q], signal)
    return results[0]
  }

  return await embedOneGemini(q, 'RETRIEVAL_QUERY', signal)
}
