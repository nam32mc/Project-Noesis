import { z } from 'zod'
import type { GoogleGenAI } from '@google/genai'
import { handle } from './register'
import { saveKey, clearKey, hasKey, loadKey } from '../ai/key-store'
import {
  getAi,
  getModelNames,
  getProvider,
  getLocalUrl,
  resetCachedAi,
  getGeminiUseVertex,
  createGoogleGenAiClient,
  filterChatAndEmbeddingModels
} from '../ai/client'
import { setMeta, getMeta, deleteMeta } from '../db/meta-repo'
import { getDb } from '../db/connection'
import { clearQueryVecCache } from '../retrieval/hybrid-search'
import {
  EMBEDDING_DIM,
  LLM_MODEL_DEFAULT,
  LLM_MODEL_FALLBACKS,
  EMBEDDING_MODEL_DEFAULT,
  EMBEDDING_MODEL_FALLBACKS
} from '@shared/constants'
import type { ModelOption } from '@shared/types'

async function discoverGeminiModels(apiKey: string): Promise<{
  ai: GoogleGenAI
  useVertex: boolean
  llm: string[]
  embedding: string[]
  fromApi: boolean
}> {
  const preferred = getGeminiUseVertex()
  const attempts = [preferred, !preferred]

  for (const useVertex of attempts) {
    try {
      const ai = createGoogleGenAiClient(apiKey, useVertex)
      const pager = await ai.models.list({ config: { pageSize: 100 } })
      const raw: { name?: string; supportedActions?: string[] }[] = []
      for await (const m of pager) {
        raw.push({ name: m.name, supportedActions: m.supportedActions })
        if (raw.length >= 150) break
      }

      const filtered = filterChatAndEmbeddingModels(raw)
      if (filtered.llm.length > 0 || filtered.embedding.length > 0) {
        setMeta('gemini_use_vertexai', useVertex ? '1' : '0')
        resetCachedAi()
        return {
          ai,
          useVertex,
          llm: filtered.llm.length > 0 ? filtered.llm : [LLM_MODEL_DEFAULT, ...LLM_MODEL_FALLBACKS],
          embedding:
            filtered.embedding.length > 0
              ? filtered.embedding
              : [EMBEDDING_MODEL_DEFAULT, ...EMBEDDING_MODEL_FALLBACKS],
          fromApi: true
        }
      }
    } catch {
      // thử chế độ endpoint còn lại
    }
  }

  return {
    ai: getAi(),
    useVertex: preferred,
    llm: [LLM_MODEL_DEFAULT, ...LLM_MODEL_FALLBACKS],
    embedding: [EMBEDDING_MODEL_DEFAULT, ...EMBEDDING_MODEL_FALLBACKS],
    fromApi: false
  }
}

export function registerSettingsIpc(): void {
  handle('settings:get', z.undefined(), () => {
    const models = getModelNames()
    const provider = getProvider()
    return {
      hasKey: hasKey(provider),
      llmModel: models.llm,
      embeddingModel: models.embedding,
      provider,
      localUrl: getLocalUrl(),
      rerankEnabled: getMeta('rerank_enabled') === '1'
    }
  })

  handle('settings:setKey', z.object({ apiKey: z.string().min(1) }), (req) => {
    const provider = getProvider()
    saveKey(req.apiKey.trim(), provider)
    if (provider === 'gemini') {
      deleteMeta('gemini_use_vertexai')
    }
    resetCachedAi()
  })

  handle('settings:clearKey', z.undefined(), () => {
    const provider = getProvider()
    clearKey(provider)
    if (provider === 'gemini') {
      deleteMeta('gemini_use_vertexai')
    }
    resetCachedAi()
  })

  handle(
    'settings:setProvider',
    z.object({
      provider: z.enum(['gemini', 'local', 'openrouter']),
      localUrl: z.string().optional()
    }),
    (req) => {
      setMeta('api_provider', req.provider)
      if (req.localUrl) {
        setMeta('local_api_url', req.localUrl)
      }
    }
  )

  handle('settings:setRerank', z.object({ enabled: z.boolean() }), (req) => {
    setMeta('rerank_enabled', req.enabled ? '1' : '0')
  })

  handle('settings:testKey', z.undefined(), async () => {
    const provider = getProvider()

    if (provider === 'local') {
      const localUrl = getLocalUrl().replace(/\/$/, '')
      try {
        const res = await fetch(`${localUrl}/models`, { method: 'GET' })
        if (!res.ok) {
          return {
            ok: false,
            message: `LM Studio phản hồi lỗi HTTP ${res.status}: ${await res.text().catch(() => '')}`
          }
        }
        const data = (await res.json()) as { data?: { id: string }[] }
        const count = data.data?.length || 0
        return {
          ok: true,
          message: `Kết nối LM Studio thành công! Tìm thấy ${count} model đang tải.`
        }
      } catch (err) {
        return {
          ok: false,
          message: `Không thể kết nối đến LM Studio tại ${localUrl}. Hãy kiểm tra xem Server trong LM Studio đã được bật (Start Server) chưa. (${err instanceof Error ? err.message : String(err)})`
        }
      }
    }

    if (provider === 'openrouter') {
      const key = loadKey('openrouter')
      if (!key) {
        return {
          ok: false,
          message: 'Chưa lưu OpenRouter API Key. Hãy nhập key và bấm Lưu trước khi kiểm tra.'
        }
      }
      try {
        const res = await fetch('https://openrouter.ai/api/v1/auth/key', {
          headers: { Authorization: `Bearer ${key}` }
        })
        if (!res.ok) {
          const text = await res.text().catch(() => '')
          return {
            ok: false,
            message: `OpenRouter phản hồi lỗi HTTP ${res.status}: ${text || 'API key không hợp lệ.'}`
          }
        }
        const data = (await res.json()) as {
          data?: { label?: string; usage?: number; limit?: number; is_free_tier?: boolean }
        }
        const info = data.data
        const usageStr = info?.usage !== undefined ? `Đã dùng: $${info.usage.toFixed(4)}` : ''
        const limitStr = info?.limit ? ` / Hạn mức: $${info.limit}` : ''
        const labelStr = info?.label ? ` (${info.label})` : ''
        return {
          ok: true,
          message: `Kết nối OpenRouter thành công!${labelStr} ${usageStr}${limitStr}`.trim()
        }
      } catch (err) {
        return {
          ok: false,
          message: `Không thể kết nối đến OpenRouter API: ${err instanceof Error ? err.message : String(err)}`
        }
      }
    }

    // Provider = Gemini: tự dò endpoint (AI Studio / Vertex Express) và danh sách model khả dụng
    try {
      const rawKey = loadKey('gemini')?.trim()
      if (!rawKey) {
        return {
          ok: false,
          message: 'Chưa thiết lập Gemini API key. Vui lòng nhập và bấm Lưu trước khi kiểm tra.'
        }
      }

      const models = getModelNames('gemini')
      const discovered = await discoverGeminiModels(rawKey)
      let activeAi = discovered.ai
      let activeVertex = discovered.useVertex

      const llmCandidates = Array.from(
        new Set([
          ...(!discovered.fromApi || discovered.llm.includes(models.llm) ? [models.llm] : []),
          ...discovered.llm.slice(0, 4)
        ])
      )

      // 1. Tự dò model LLM khả dụng đầu tiên
      let workingLlm: string | null = null
      let lastLlmErr: unknown = null
      const endpointOrder = discovered.fromApi
        ? [activeVertex]
        : [activeVertex, !activeVertex]

      for (const useVertex of endpointOrder) {
        const client =
          useVertex === discovered.useVertex
            ? discovered.ai
            : createGoogleGenAiClient(rawKey, useVertex)
        for (const candidate of llmCandidates) {
          try {
            const res = await client.models.generateContent({
              model: candidate,
              contents: 'OK'
            })
            if (res.text) {
              workingLlm = candidate
              activeAi = client
              activeVertex = useVertex
              setMeta('gemini_use_vertexai', useVertex ? '1' : '0')
              resetCachedAi()
              break
            }
          } catch (err) {
            lastLlmErr = err
          }
        }
        if (workingLlm) break
      }

      if (!workingLlm) {
        const errMsg = lastLlmErr instanceof Error ? lastLlmErr.message : String(lastLlmErr ?? '')
        return {
          ok: false,
          message: `Không tìm thấy model LLM khả dụng (đã thử ${llmCandidates.join(', ')}): ${errMsg}`
        }
      }

      if (workingLlm !== models.llm) {
        setMeta('llm_model:gemini', workingLlm)
      }

      // 2. Tự dò model Embedding khả dụng (không phá chỉ mục local hiện có)
      const embCandidates = Array.from(
        new Set([
          ...(!discovered.fromApi || discovered.embedding.includes(models.embedding)
            ? [models.embedding]
            : []),
          ...discovered.embedding.slice(0, 3)
        ])
      )

      let workingEmb: string | null = null
      for (const candidate of embCandidates) {
        try {
          await activeAi.models.embedContent({
            model: candidate,
            contents: ['test'],
            config: { outputDimensionality: EMBEDDING_DIM }
          })
          workingEmb = candidate
          break
        } catch {
          // thử ứng viên embedding tiếp theo
        }
      }

      if (workingEmb && workingEmb !== models.embedding) {
        setMeta('embedding_model:gemini', workingEmb)
      }

      const modeLabel = activeVertex ? 'Vertex AI Express' : 'Google AI Studio'
      const listNote = discovered.fromApi
        ? `Dò được ${discovered.llm.length} LLM & ${discovered.embedding.length} Embedding khả dụng.`
        : 'Dùng danh sách model mặc định.'

      if (workingEmb) {
        return {
          ok: true,
          message: `Kết nối ${modeLabel} thành công! ${listNote} Đã chọn: LLM = ${workingLlm}, Embedding = ${workingEmb}.`
        }
      }

      return {
        ok: true,
        message: `Kết nối ${modeLabel} LLM (${workingLlm}) thành công! ${listNote} Lưu ý: Embedding chưa khả dụng trên key này — vẫn chat & tạo bài giảng trực quan bình thường.`
      }
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Lỗi không xác định khi kiểm tra key.'
      }
    }
  })

  handle(
    'settings:setModels',
    z.object({ llmModel: z.string().min(1), embeddingModel: z.string().min(1) }),
    (req) => {
      const provider = getProvider()
      const current = getModelNames(provider)
      const db = getDb()
      const nextLlm = req.llmModel.trim()
      const nextEmb = req.embeddingModel.trim()

      if (nextEmb !== current.embedding) {
        // Áp dụng quy tắc đổi model embedding (docs/02 mục 7)
        clearQueryVecCache()
        db.transaction(() => {
          db.exec('DROP TABLE IF EXISTS chunk_vectors;')
          db.exec(
            `CREATE VIRTUAL TABLE chunk_vectors USING vec0(chunk_id INTEGER PRIMARY KEY, embedding FLOAT[${EMBEDDING_DIM}] distance_metric=cosine);`
          )
          db.prepare("UPDATE files SET status='pending', content_hash=NULL").run()
        })()
      }

      setMeta(`llm_model:${provider}`, nextLlm)
      setMeta(`embedding_model:${provider}`, nextEmb)
    }
  )

  handle('models:list', z.undefined(), async () => {
    const provider = getProvider()

    if (provider === 'local') {
      const localUrl = getLocalUrl().replace(/\/$/, '')
      try {
        const res = await fetch(`${localUrl}/models`, { method: 'GET' })
        if (res.ok) {
          const data = (await res.json()) as { data?: { id: string }[] }
          const modelIds = data.data?.map((m) => m.id) || []
          return {
            llm: modelIds,
            embedding: modelIds
          }
        }
      } catch {
        // fallback
      }
      return {
        llm: ['qwen2.5-7b-instruct', 'llama-3.2-3b-instruct'],
        embedding: ['text-embedding-nomic-embed-text-v1.5']
      }
    }

    if (provider === 'openrouter') {
      const key = loadKey('openrouter')
      const headers: Record<string, string> = {}
      if (key) {
        headers['Authorization'] = `Bearer ${key}`
      }
      try {
        const [modelsRes, embedRes] = await Promise.all([
          fetch('https://openrouter.ai/api/v1/models', { headers }),
          fetch('https://openrouter.ai/api/v1/embeddings/models', { headers }).catch(() => null)
        ])

        if (modelsRes.ok) {
          const data = (await modelsRes.json()) as {
            data?: {
              id: string
              name?: string
              context_length?: number
              pricing?: { prompt?: string; completion?: string }
            }[]
          }
          const modelOptions: ModelOption[] = []
          const llm: string[] = []
          for (const m of data.data || []) {
            const parts = m.id.split('/')
            const vendorSlug = parts.length > 1 ? parts[0] : 'Khác'
            const vendorName = m.name?.includes(':') ? m.name.split(':')[0].trim() : vendorSlug
            const isFree =
              m.id.endsWith(':free') ||
              (m.pricing?.prompt === '0' && m.pricing?.completion === '0')

            modelOptions.push({
              id: m.id,
              name: m.name || m.id,
              vendor: vendorName,
              contextLength: m.context_length,
              isFree
            })
            llm.push(m.id)
          }

          let embeddingOptions: ModelOption[] = [
            {
              id: 'openai/text-embedding-3-small',
              name: 'OpenAI: Text Embedding 3 Small (Khuyên dùng, 768 chiều)',
              vendor: 'OpenAI',
              isFree: false
            },
            {
              id: 'baai/bge-base-en-v1.5',
              name: 'BAAI: BGE Base EN v1.5 (768 chiều)',
              vendor: 'BAAI',
              isFree: false
            },
            {
              id: 'sentence-transformers/all-mpnet-base-v2',
              name: 'Sentence Transformers: All MPNet Base v2 (768 chiều)',
              vendor: 'Sentence Transformers',
              isFree: false
            },
            {
              id: 'intfloat/e5-base-v2',
              name: 'Intfloat: E5 Base v2 (768 chiều)',
              vendor: 'Intfloat',
              isFree: false
            },
            {
              id: 'google/gemini-embedding-001',
              name: 'Google: Gemini Embedding 001',
              vendor: 'Google',
              isFree: false
            },
            {
              id: 'nvidia/nemotron-3.5-embed-1b:free',
              name: 'NVIDIA: Nemotron 3.5 Embed 1B (free)',
              vendor: 'NVIDIA',
              isFree: true
            }
          ]

          if (embedRes && embedRes.ok) {
            try {
              const embedData = (await embedRes.json()) as {
                data?: {
                  id: string
                  name?: string
                  pricing?: { prompt?: string; completion?: string }
                }[]
              }
              if (embedData.data && embedData.data.length > 0) {
                embeddingOptions = embedData.data.map((em) => {
                  const parts = em.id.split('/')
                  const vendorSlug = parts.length > 1 ? parts[0] : 'Khác'
                  const vendorName =
                    em.name?.includes(':') ? em.name.split(':')[0].trim() : vendorSlug
                  const isFree =
                    em.id.endsWith(':free') ||
                    (em.pricing?.prompt === '0' && em.pricing?.completion === '0')
                  return {
                    id: em.id,
                    name: em.name || em.id,
                    vendor: vendorName,
                    isFree
                  }
                })
              }
            } catch {
              // fallback
            }
          }

          const embedding = embeddingOptions.map((e) => e.id)

          return {
            llm,
            embedding,
            modelOptions,
            embeddingOptions
          }
        }
      } catch {
        // fallback
      }

      return {
        llm: [
          'google/gemini-2.0-flash-exp:free',
          'deepseek/deepseek-chat',
          'anthropic/claude-3.5-sonnet',
          'openai/gpt-4o-mini',
          'meta-llama/llama-3.3-70b-instruct:free'
        ],
        embedding: ['openai/text-embedding-3-small', 'baai/bge-base-en-v1.5'],
        modelOptions: [
          {
            id: 'google/gemini-2.0-flash-exp:free',
            name: 'Google: Gemini 2.0 Flash (free)',
            vendor: 'Google',
            isFree: true
          },
          {
            id: 'deepseek/deepseek-chat',
            name: 'DeepSeek: DeepSeek Chat (V3)',
            vendor: 'DeepSeek',
            isFree: false
          },
          {
            id: 'anthropic/claude-3.5-sonnet',
            name: 'Anthropic: Claude 3.5 Sonnet',
            vendor: 'Anthropic',
            isFree: false
          },
          {
            id: 'openai/gpt-4o-mini',
            name: 'OpenAI: GPT-4o-mini',
            vendor: 'OpenAI',
            isFree: false
          },
          {
            id: 'meta-llama/llama-3.3-70b-instruct:free',
            name: 'Meta: Llama 3.3 70B (free)',
            vendor: 'Meta',
            isFree: true
          }
        ]
      }
    }

    const key = loadKey('gemini')?.trim()
    if (!key) {
      return {
        llm: [LLM_MODEL_DEFAULT, ...LLM_MODEL_FALLBACKS],
        embedding: [EMBEDDING_MODEL_DEFAULT, ...EMBEDDING_MODEL_FALLBACKS]
      }
    }
    const discovered = await discoverGeminiModels(key)
    return {
      llm: discovered.llm,
      embedding: discovered.embedding
    }
  })
}
