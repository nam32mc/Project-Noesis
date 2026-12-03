import { describe, it, expect, vi } from 'vitest'

vi.mock('electron', () => ({
  app: { getPath: () => '' },
  safeStorage: { isEncryptionAvailable: () => false }
}))

const metaStore = new Map<string, string>()

vi.mock('../db/meta-repo', () => ({
  getMeta: (key: string) => metaStore.get(key) ?? null,
  setMeta: (key: string, val: string) => {
    metaStore.set(key, val)
  },
  deleteMeta: (key: string) => {
    metaStore.delete(key)
  }
}))

import {
  isVertexExpressKey,
  sanitizeProviderModel,
  getModelNames,
  filterChatAndEmbeddingModels
} from './client'
import { LLM_MODEL_DEFAULT, EMBEDDING_MODEL_DEFAULT } from '@shared/constants'

describe('ai client provider helpers', () => {
  it('detects Vertex AI Express AQ. keys vs AI Studio keys', () => {
    expect(isVertexExpressKey('AQ.Ab8RN6IKdxvtXI29QVsMTc1vWR9paRCw')).toBe(true)
    expect(isVertexExpressKey('  AQ.TestKey123  ')).toBe(true)
    expect(isVertexExpressKey('AIzaSyD-example-key')).toBe(false)
    expect(isVertexExpressKey('')).toBe(false)
  })

  it('rejects LM Studio or OpenRouter model IDs when provider is gemini', () => {
    expect(sanitizeProviderModel('gemini', 'llm', 'qwen_qwen3.5-9b')).toBe(LLM_MODEL_DEFAULT)
    expect(
      sanitizeProviderModel('gemini', 'embedding', 'text-embedding-nomic-embed-text-v1.5@f16')
    ).toBe(EMBEDDING_MODEL_DEFAULT)
    expect(
      sanitizeProviderModel('gemini', 'embedding', 'text-embedding-nomic-embed-text-v1.5')
    ).toBe(EMBEDDING_MODEL_DEFAULT)
    expect(sanitizeProviderModel('gemini', 'llm', 'google/gemini-2.0-flash-exp:free')).toBe(
      LLM_MODEL_DEFAULT
    )
    expect(sanitizeProviderModel('gemini', 'llm', 'gemini-2.5-pro')).toBe('gemini-2.5-pro')
    expect(sanitizeProviderModel('gemini', 'llm', 'gemma-4-31b-it')).toBe('gemma-4-31b-it')
    expect(sanitizeProviderModel('gemini', 'embedding', 'gemini-embedding-001')).toBe(
      'gemini-embedding-001'
    )
  })

  it('preserves LM Studio model names when provider is local', () => {
    expect(sanitizeProviderModel('local', 'llm', 'qwen_qwen3.5-9b')).toBe('qwen_qwen3.5-9b')
    expect(
      sanitizeProviderModel('local', 'embedding', 'text-embedding-nomic-embed-text-v1.5@f16')
    ).toBe('text-embedding-nomic-embed-text-v1.5@f16')
  })

  it('isolates model settings per provider while keeping legacy local fallback', () => {
    metaStore.clear()
    metaStore.set('api_provider', 'gemini')
    metaStore.set('llm_model', 'qwen_qwen3.5-9b')
    metaStore.set('embedding_model', 'text-embedding-nomic-embed-text-v1.5@f16')

    expect(getModelNames('gemini')).toEqual({
      llm: LLM_MODEL_DEFAULT,
      embedding: EMBEDDING_MODEL_DEFAULT
    })
    expect(getModelNames('local')).toEqual({
      llm: 'qwen_qwen3.5-9b',
      embedding: 'text-embedding-nomic-embed-text-v1.5@f16'
    })

    metaStore.set('llm_model:gemini', 'gemini-2.5-pro')
    expect(getModelNames('gemini').llm).toBe('gemini-2.5-pro')
    expect(getModelNames('local').llm).toBe('qwen_qwen3.5-9b')
  })

  it('filters specialized non-chat models and prioritizes high-quota Gemini/Gemma models', () => {
    const raw = [
      { name: 'models/gemini-3.8-flash-tts', supportedActions: ['generateContent'] },
      { name: 'models/imagen-3.0-generate-002', supportedActions: ['generateContent'] },
      { name: 'models/veo-2.0-generate-001', supportedActions: ['generateContent'] },
      { name: 'models/lyria-realtime-exp', supportedActions: ['generateContent'] },
      { name: 'models/nano-banana-2', supportedActions: ['generateContent'] },
      { name: 'models/gemini-robotics-er-2-preview', supportedActions: ['generateContent'] },
      { name: 'models/gemma-4-31b-it', supportedActions: ['generateContent'] },
      { name: 'models/gemini-3.8-flash', supportedActions: ['generateContent'] },
      { name: 'models/gemini-3.5-flash-lite', supportedActions: ['generateContent'] },
      { name: 'models/gemini-embedding-2', supportedActions: ['embedContent'] },
      { name: 'models/gemini-embedding-001', supportedActions: ['embedContent'] }
    ]

    const { llm, embedding } = filterChatAndEmbeddingModels(raw)
    expect(llm).toEqual(['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemma-4-31b-it'])
    expect(embedding).toEqual(['gemini-embedding-001', 'gemini-embedding-2'])
  })
})
