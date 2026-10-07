import { getDb } from './connection'
import { randomUUID } from 'crypto'

export interface ChatSession {
  id: string
  workspace_id: string
  title: string
  mode: 'rag' | 'socratic'
  created_at: number
}

export interface ChatMessage {
  id: string
  session_id: string
  role: 'user' | 'ai' | 'system'
  content: string
  citations_json?: string
  metadata_json?: string
  timestamp: number
}

export const chatRepo = {
  createSession(workspaceId: string, title: string, mode: 'rag' | 'socratic' = 'rag'): ChatSession {
    const db = getDb()
    const session: ChatSession = {
      id: randomUUID(),
      workspace_id: workspaceId,
      title,
      mode,
      created_at: Date.now()
    }
    
    db.prepare(`
      INSERT INTO chat_sessions (id, workspace_id, title, mode, created_at)
      VALUES (@id, @workspace_id, @title, @mode, @created_at)
    `).run(session)
    
    return session
  },
  
  getSessions(workspaceId: string): ChatSession[] {
    const db = getDb()
    return db.prepare(`
      SELECT * FROM chat_sessions WHERE workspace_id = ? ORDER BY created_at DESC
    `).all(workspaceId) as ChatSession[]
  },
  
  addMessage(message: Omit<ChatMessage, 'id' | 'timestamp'>): ChatMessage {
    const db = getDb()
    const fullMessage: ChatMessage = {
      ...message,
      id: randomUUID(),
      timestamp: Date.now()
    }
    
    db.prepare(`
      INSERT INTO messages (id, session_id, role, content, citations_json, metadata_json, timestamp)
      VALUES (@id, @session_id, @role, @content, @citations_json, @metadata_json, @timestamp)
    `).run({
      ...fullMessage,
      citations_json: fullMessage.citations_json || null,
      metadata_json: fullMessage.metadata_json || null
    })
    
    return fullMessage
  },
  
  getMessages(sessionId: string): ChatMessage[] {
    const db = getDb()
    return db.prepare(`
      SELECT * FROM messages WHERE session_id = ? ORDER BY timestamp ASC
    `).all(sessionId) as ChatMessage[]
  }
}
