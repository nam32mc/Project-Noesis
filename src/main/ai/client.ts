import { GoogleGenAI } from '@google/genai'
import { loadKey } from './key-store'
import { AppException } from './errors'
import { getMeta } from '../db/meta-repo'
import {
  LLM_MODEL_DEFAULT,
  EMBEDDING_MODEL_DEFAULT,
  LOCAL_API_URL_DEFAULT,
  OPENROUTER_API_URL_DEFAULT,
  OPENROUTER_LLM_DEFAULT,
  OPENROUTER_EMBEDDING_DEFAULT
} from '@shared/constants'
import type { ApiProvider } from '@shared/types'

let cachedAi: GoogleGenAI | null = null
let cachedKey: string | null = null
let cachedVertex: boolean | null = null

export function resetCachedAi(): void {
  cachedAi = null
  cachedKey = null
  cachedVertex = null
}

export function isVertexExpressKey(key: string): boolean {
  return key.trim().startsWith('AQ.')
}

export function getGeminiUseVertex(): boolean {
  const v = getMeta('gemini_use_vertexai')
  if (v === '1') return true
  if (v === '0') return false
  return false
}

export function createGoogleGenAiClient(apiKey: string, vertexai: boolean): GoogleGenAI {
  return new GoogleGenAI({ apiKey: apiKey.trim(), vertexai })
}

const EXCLUDED_LLM_RE =
  /(?:tts|image|imagen|veo|lyria|robotics|computer-use|deep-research|transcribe|embedding|aqa|nano-banana)/i

const LLM_PRIORITY = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash',
  'gemini-4-hydrogen',
  'gemini-3-flash',
  'gemma-4-31b',
  'gemma-4-26b'
]

const EMBEDDING_PRIORITY = ['gemini-embedding-001', 'gemini-embedding-2', 'text-embedding-004']

function priorityRank(name: string, table: string[]): number {
  const idx = table.findIndex((p) => name === p || name.startsWith(`${p}-`))
  return idx === -1 ? 999 : idx
}

export function filterChatAndEmbeddingModels(
  models: { name?: string; supportedActions?: string[] }[]
): { llm: string[]; embedding: string[] } {
  const llmSet = new Set<string>()
  const embSet = new Set<string>()

  for (const m of models) {
    const name = (m.name ?? '').replace(/^models\//i, '').trim()
    if (!name) continue

    const actions = m.supportedActions ?? []
    if (actions.includes('embedContent') || /embedding/i.test(name)) {
      embSet.add(name)
      continue
    }

    const canGenerate =
      actions.includes('generateContent') || (actions.length === 0 && /^(?:gemini|gemma)-/i.test(name))
    if (canGenerate && !EXCLUDED_LLM_RE.test(name)) {
      llmSet.add(name)
    }
  }

  const llm = [...llmSet].sort(
    (a, b) => priorityRank(a, LLM_PRIORITY) - priorityRank(b, LLM_PRIORITY)
  )
  const embedding = [...embSet].sort(
    (a, b) => priorityRank(a, EMBEDDING_PRIORITY) - priorityRank(b, EMBEDDING_PRIORITY)
  )

  return { llm, embedding }
}

export function sanitizeProviderModel(
  provider: ApiProvider,
  kind: 'llm' | 'embedding',
  raw: string | null | undefined
): string {
  const trimmed = (raw ?? '').trim()

  if (provider === 'gemini') {
    const clean = trimmed.replace(/^models\//i, '')
    if (
      clean &&
      !clean.includes('/') &&
      !clean.includes('@') &&
      !/nomic|bge|e5|qwen|llama|mistral|deepseek|openai|all-mpnet/i.test(clean) &&
      /^(?:gemini-|gemma-|text-embedding-\d|embedding-\d)/i.test(clean)
    ) {
      return clean
    }
    return kind === 'llm' ? LLM_MODEL_DEFAULT : EMBEDDING_MODEL_DEFAULT
  }

  if (provider === 'openrouter') {
    if (trimmed && trimmed.includes('/')) {
      return trimmed
    }
    return kind === 'llm' ? OPENROUTER_LLM_DEFAULT : OPENROUTER_EMBEDDING_DEFAULT
  }

  if (trimmed) return trimmed
  return kind === 'llm' ? 'qwen2.5-7b-instruct' : 'text-embedding-nomic-embed-text-v1.5'
}

export function getProvider(): ApiProvider {
  return (getMeta('api_provider') as ApiProvider) || 'gemini'
}

export function getLocalUrl(): string {
  const raw = getMeta('local_api_url') || LOCAL_API_URL_DEFAULT
  // LM Studio hiển thị "Reachable at http://127.0.0.1:1234" (không có /v1) — người dùng
  // hay copy thế vào Settings. Chuẩn hoá tự động: thiếu /v1 thì thêm vào.
  const trimmed = raw.replace(/\/+$/, '')
  return /\/v\d+$/.test(trimmed) ? trimmed : `${trimmed}/v1`
}

export function getOpenRouterUrl(): string {
  return (getMeta('openrouter_api_url') || OPENROUTER_API_URL_DEFAULT).replace(/\/+$/, '')
}

export function getOpenRouterKey(): string {
  const key = loadKey('openrouter')
  if (!key) {
    throw new AppException(
      'NO_API_KEY',
      'Chưa thiết lập OpenRouter API key. Vui lòng vào Cài đặt để nhập key.'
    )
  }
  return key
}

export function getAi(): GoogleGenAI {
  const key = loadKey('gemini')?.trim()
  if (!key) {
    throw new AppException(
      'NO_API_KEY',
      'Chưa thiết lập Gemini API key. Vui lòng vào Cài đặt để nhập key.'
    )
  }
  const vertexai = getGeminiUseVertex()
  if (cachedAi && cachedKey === key && cachedVertex === vertexai) {
    return cachedAi
  }
  cachedKey = key
  cachedVertex = vertexai
  cachedAi = createGoogleGenAiClient(key, vertexai)
  return cachedAi
}

export function getModelNames(targetProvider?: ApiProvider): { llm: string; embedding: string } {
  const provider = targetProvider ?? getProvider()
  let rawLlm = getMeta(`llm_model:${provider}`)
  let rawEmb = getMeta(`embedding_model:${provider}`)

  // Giữ nguyên cấu hình LM Studio cũ nếu người dùng chưa lưu theo key riêng
  if (provider === 'local') {
    if (!rawLlm) rawLlm = getMeta('llm_model')
    if (!rawEmb) rawEmb = getMeta('embedding_model')
  }

  return {
    llm: sanitizeProviderModel(provider, 'llm', rawLlm),
    embedding: sanitizeProviderModel(provider, 'embedding', rawEmb)
  }
}
