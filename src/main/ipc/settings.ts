import { z } from 'zod'
import { handle } from './register'
import { saveKey, clearKey, hasKey, loadKey } from '../ai/key-store'
import { getAi, getModelNames, getProvider, getLocalUrl } from '../ai/client'
import { setMeta, getMeta } from '../db/meta-repo'
import { getDb } from '../db/connection'
import { clearQueryVecCache } from '../retrieval/hybrid-search'
import { EMBEDDING_DIM } from '@shared/constants'
import type { ModelOption } from '@shared/types'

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
    saveKey(req.apiKey, getProvider())
  })

  handle('settings:clearKey', z.undefined(), () => {
    clearKey(getProvider())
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

    // Provider = Gemini
    try {
      const ai = getAi()
      const models = getModelNames()

      // Test embedding
      let embOk = false
      try {
        await ai.models.embedContent({
          model: models.embedding,
          contents: ['test'],
          config: { outputDimensionality: EMBEDDING_DIM }
        })
        embOk = true
      } catch (err) {
        return {
          ok: false,
          message: `Lỗi kết nối model embedding (${models.embedding}): ${err instanceof Error ? err.message : String(err)}`
        }
      }

      // Test LLM generate
      let llmOk = false
      try {
        const res = await ai.models.generateContent({
          model: models.llm,
          contents: 'Trả lời đúng một từ: OK'
        })
        if (res.text) llmOk = true
      } catch (err) {
        return {
          ok: false,
          message: `Lỗi kết nối model LLM (${models.llm}): ${err instanceof Error ? err.message : String(err)}`
        }
      }

      if (embOk && llmOk) {
        return { ok: true, message: 'Kết nối API Gemini thành công!' }
      }
      return { ok: false, message: 'Kiểm tra thất bại.' }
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
      const current = getModelNames()
      const db = getDb()

      if (req.embeddingModel !== current.embedding) {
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

      setMeta('llm_model', req.llmModel)
      setMeta('embedding_model', req.embeddingModel)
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

    try {
      const ai = getAi()
      const llm: string[] = []
      const embedding: string[] = []

      for await (const m of await ai.models.list()) {
        const name = (m.name ?? '').replace('models/', '')
        if (m.supportedActions?.includes('embedContent')) {
          embedding.push(name)
        }
        if (m.supportedActions?.includes('generateContent') && name.startsWith('gemini')) {
          llm.push(name)
        }
      }

      return { llm, embedding }
    } catch {
      return {
        llm: ['gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-2.5-flash'],
        embedding: ['gemini-embedding-2', 'gemini-embedding-2-preview', 'gemini-embedding-001']
      }
    }
  })
}
