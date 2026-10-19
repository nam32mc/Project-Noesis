import { z } from 'zod'
import { handle } from './register'
import { saveKey, clearKey, hasKey } from '../ai/key-store'
import { getAi, getModelNames } from '../ai/client'
import { setMeta } from '../db/meta-repo'
import { getDb } from '../db/connection'
import { EMBEDDING_DIM } from '@shared/constants'

export function registerSettingsIpc(): void {
  handle('settings:get', z.undefined(), () => {
    const models = getModelNames()
    return {
      hasKey: hasKey(),
      llmModel: models.llm,
      embeddingModel: models.embedding
    }
  })

  handle('settings:setKey', z.object({ apiKey: z.string().min(1) }), (req) => {
    saveKey(req.apiKey)
  })

  handle('settings:clearKey', z.undefined(), () => {
    clearKey()
  })

  handle('settings:testKey', z.undefined(), async () => {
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
