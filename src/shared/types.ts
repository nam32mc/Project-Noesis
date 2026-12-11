import type { VisualSpec } from './visual-spec'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
} // chuẩn hoá 0..1, gốc = góc trên-trái của trang

export type Locator =
  | { kind: 'pdf'; pages: { page: number; rects: Rect[] }[] } // page bắt đầu từ 1
  | { kind: 'docx'; blockIdxs: number[] } // data-block trong HTML
  | { kind: 'pptx'; slide: number } // slide bắt đầu từ 1

export type FileExt = 'pdf' | 'docx' | 'pptx'
export type FileStatus = 'pending' | 'indexing' | 'indexed' | 'error' | 'needs_ocr'
export type ChatMode = 'rag' | 'socratic' | 'visual' | 'snapshot'
export type AnswerDepth = 'concise' | 'balanced' | 'detailed'
export type SearchScope = 'workspace' | 'active_file'
export type RetrievalMode = 'bm25' | 'vector' | 'hybrid'
export type ApiProvider = 'gemini' | 'local' | 'openrouter'

export interface VisualLesson {
  id: string
  title: string
  html: string
  spec?: VisualSpec
  createdAt: number
}

export interface ActiveViewerContext {
  fileId?: string
  fileName?: string
  page?: number
  lessonId?: string
  lessonTitle?: string
}

export interface ModelOption {
  id: string
  name: string
  vendor?: string
  contextLength?: number
  isFree?: boolean
}

export interface Workspace {
  id: string
  name: string
  rootPath: string
  createdAt: number
  lastIndexedAt: number | null
}

export interface FileEntry {
  id: string
  workspaceId: string
  relPath: string
  name: string
  ext: FileExt
  sizeBytes: number
  status: FileStatus
  errorMsg: string | null
  pageCount: number | null
  chunkCount: number
}

export interface SourceRef {
  ref: string // 'C1'..'C5'
  chunkId: number
  fileId: string
  fileName: string
  label: string // 'Trang 14' | 'Slide 3' | tên mục
  locator: Locator
  snippet: string // ≤ 240 ký tự
}

export interface ChatSession {
  id: string
  workspaceId: string
  title: string
  createdAt: number
  updatedAt: number
}

export interface ChatMessage {
  id: string
  sessionId: string
  role: 'user' | 'assistant'
  content: string
  sources: SourceRef[]
  mode: ChatMode
  imageThumb: string | null
  createdAt: number
}

export interface QuizQuestion {
  id: string
  idx: number
  question: string
  options: string[]
  correctIndex: number
  explanation: string
  source: SourceRef | null
}

export interface Quiz {
  id: string
  workspaceId: string
  title: string
  createdAt: number
  questions: QuizQuestion[]
}

export interface QuizSummary {
  id: string
  title: string
  createdAt: number
  total: number
  bestScore: number | null
  attempts: number
}

export interface QuizAttemptResult {
  attemptId: string
  score: number
  total: number
  details: { questionId: string; chosenIndex: number | null; correct: boolean }[]
}

export interface IndexProgress {
  workspaceId: string
  phase: 'scan' | 'parse' | 'embed' | 'save' | 'done' | 'cancelled' | 'error'
  fileName: string | null
  filesDone: number
  filesTotal: number
  chunksDone: number
  chunksTotal: number
  message: string
}

export type ErrorCode =
  | 'NO_API_KEY'
  | 'API_RATE_LIMIT'
  | 'API_ERROR'
  | 'NOT_FOUND'
  | 'INVALID_INPUT'
  | 'PARSE_FAILED'
  | 'INDEX_REQUIRED'
  | 'CANCELLED'
  | 'INTERNAL'

export interface AppError {
  code: ErrorCode
  message: string
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: AppError }

export type ChatEvent =
  | { requestId: string; type: 'status'; text: string }
  | { requestId: string; type: 'sources'; sources: SourceRef[] }
  | { requestId: string; type: 'token'; text: string }
  | { requestId: string; type: 'done'; messageId: string; finalText: string }
  | { requestId: string; type: 'error'; error: AppError }

export type PendingQuote =
  | { kind: 'chat'; messageId: string; text: string }
  | { kind: 'pdf-text'; fileId: string; fileName: string; page: number; text: string }
  | {
      kind: 'pdf-image'
      fileId: string
      fileName: string
      page: number
      imageBase64: string
      thumbBase64?: string
      rect: Rect
    }

export type SideQuestionAnchor =
  | { kind: 'standalone'; fileId?: string; fileName?: string; page?: number }
  | { kind: 'chat'; sessionId: string; messageId: string; quoteText: string; occurrence: number }
  | {
      kind: 'pdf-text'
      fileId: string
      fileName: string
      page: number
      quoteText: string
      rects: Rect[]
    }
  | {
      kind: 'pdf-image'
      fileId: string
      fileName: string
      page: number
      rect: Rect
      thumbBase64?: string
    }

export interface SideQuestionMessage {
  id: string
  threadId: string
  role: 'user' | 'assistant'
  content: string
  createdAt: number
}

export interface SideQuestionThread {
  id: string
  workspaceId: string
  anchor: SideQuestionAnchor
  messages: SideQuestionMessage[]
  status: 'loading' | 'done' | 'error'
  createdAt: number
  updatedAt: number
}

export type SideQuestionEvent =
  | { threadId: string; type: 'token'; text: string }
  | { threadId: string; type: 'done'; message: SideQuestionMessage }
  | { threadId: string; type: 'error'; error: AppError }
