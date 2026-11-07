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
  const key = loadKey('gemini')
  if (!key) {
    throw new AppException(
      'NO_API_KEY',
      'Chưa thiết lập Gemini API key. Vui lòng vào Cài đặt để nhập key.'
    )
  }
  if (cachedAi && cachedKey === key) {
    return cachedAi
  }
  cachedKey = key
  cachedAi = new GoogleGenAI({ apiKey: key })
  return cachedAi
}

export function getModelNames(): { llm: string; embedding: string } {
  const provider = getProvider()
  const defaultLlm = provider === 'openrouter' ? OPENROUTER_LLM_DEFAULT : LLM_MODEL_DEFAULT
  const defaultEmb =
    provider === 'openrouter' ? OPENROUTER_EMBEDDING_DEFAULT : EMBEDDING_MODEL_DEFAULT
  const llm = getMeta('llm_model') || defaultLlm
  const embedding = getMeta('embedding_model') || defaultEmb
  return { llm, embedding }
}
