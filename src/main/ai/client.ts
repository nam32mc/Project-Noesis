import { GoogleGenAI } from '@google/genai'
import { loadKey } from './key-store'
import { AppException } from './errors'
import { getMeta } from '../db/meta-repo'
import { LLM_MODEL_DEFAULT, EMBEDDING_MODEL_DEFAULT } from '@shared/constants'

let cachedAi: GoogleGenAI | null = null
let cachedKey: string | null = null

export function getAi(): GoogleGenAI {
  const key = loadKey()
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
  const llm = getMeta('llm_model') || LLM_MODEL_DEFAULT
  const embedding = getMeta('embedding_model') || EMBEDDING_MODEL_DEFAULT
  return { llm, embedding }
}
