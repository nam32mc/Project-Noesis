export const APP_NAME = 'Noesis'

// Tên model: KHÔNG hard-code nơi khác. Settings cho phép ghi đè.
export const LLM_MODEL_DEFAULT = 'gemini-3.5-flash'
export const LLM_MODEL_FALLBACKS = ['gemini-3.1-flash-lite', 'gemini-2.5-flash'] as const
export const EMBEDDING_MODEL_DEFAULT = 'gemini-embedding-2'
export const EMBEDDING_MODEL_FALLBACKS = [
  'gemini-embedding-2-preview',
  'gemini-embedding-001'
] as const
export const EMBEDDING_DIM = 768

export const LOCAL_API_URL_DEFAULT = 'http://localhost:1234/v1'
export const OPENROUTER_API_URL_DEFAULT = 'https://openrouter.ai/api/v1'
export const OPENROUTER_LLM_DEFAULT = 'google/gemini-2.0-flash-exp:free'
export const OPENROUTER_EMBEDDING_DEFAULT = 'openai/text-embedding-3-small'

export const SUPPORTED_EXTS = ['pdf', 'docx', 'pptx'] as const

export const CHUNK = {
  targetChars: 900,
  maxChars: 1500,
  minChars: 200,
  overlapMaxChars: 400
} as const
export const SEARCH = {
  ftsTopK: 20,
  vecTopK: 20,
  vecOverfetch: 100,
  rrfK: 60,
  fuseTopK: 12,
  finalTopK: 5
} as const
export const EMBED_BATCH = 16
export const HISTORY_MESSAGES = 6
export const SNAPSHOT_MAX_SIDE = 1600
export const QUIZ_MAX_PER_CALL = 5
