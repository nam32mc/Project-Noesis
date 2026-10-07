export interface ChatSession {
  id: string
  workspace_id: string
  title: string
  mode: 'rag' | 'socratic'
  created_at: number
}

export interface Message {
  id: string
  session_id: string
  role: 'user' | 'ai'
  content: string
  citations_json?: string
  timestamp: number
}

export interface Citation {
  chunk_id: string
  page_num: number
  filename: string
  bbox?: { x: number; y: number; w: number; h: number }
}
