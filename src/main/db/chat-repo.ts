import { randomUUID } from 'crypto'
import { getDb } from './connection'
import type { ChatSession, ChatMessage, SourceRef, ChatMode } from '@shared/types'

export function createSession(
  workspaceId: string,
  title: string = 'Cuộc trò chuyện mới'
): ChatSession {
  const db = getDb()
  const now = Date.now()
  const id = randomUUID()

  db.prepare(
    `INSERT INTO chat_sessions (id, workspace_id, title, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(id, workspaceId, title, now, now)

  return {
    id,
    workspaceId,
    title,
    createdAt: now,
    updatedAt: now
  }
}

export function listSessions(workspaceId: string): ChatSession[] {
  const db = getDb()
  const rows = db
    .prepare(
      `SELECT 
        id, 
        workspace_id as workspaceId, 
        title, 
        created_at as createdAt, 
        updated_at as updatedAt
       FROM chat_sessions
       WHERE workspace_id = ?
       ORDER BY updated_at DESC`
    )
    .all(workspaceId) as ChatSession[]

  return rows
}

export function getSessionById(sessionId: string): ChatSession | null {
  const db = getDb()
  const row = db
    .prepare(
      `SELECT 
        id, 
        workspace_id as workspaceId, 
        title, 
        created_at as createdAt, 
        updated_at as updatedAt
       FROM chat_sessions
       WHERE id = ?`
    )
    .get(sessionId) as ChatSession | undefined

  return row || null
}

export function deleteSession(sessionId: string): void {
  const db = getDb()
  db.prepare('DELETE FROM chat_sessions WHERE id = ?').run(sessionId)
}

export function addMessage(data: {
  sessionId: string
  role: 'user' | 'assistant'
  content: string
  sources: SourceRef[]
  mode: ChatMode
  imageThumb: string | null
}): ChatMessage {
  const db = getDb()
  const now = Date.now()
  const id = randomUUID()

  db.transaction(() => {
    db.prepare(
      `INSERT INTO chat_messages (
        id, session_id, role, content, sources_json, mode, image_thumb, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      data.sessionId,
      data.role,
      data.content,
      JSON.stringify(data.sources),
      data.mode,
      data.imageThumb,
      now
    )

    db.prepare('UPDATE chat_sessions SET updated_at = ? WHERE id = ?').run(now, data.sessionId)
  })()

  return {
    id,
    sessionId: data.sessionId,
    role: data.role,
    content: data.content,
    sources: data.sources,
    mode: data.mode,
    imageThumb: data.imageThumb,
    createdAt: now
  }
}

export function getMessages(sessionId: string): ChatMessage[] {
  const db = getDb()
  const rows = db
    .prepare(
      `SELECT 
        id, 
        session_id as sessionId, 
        role, 
        content, 
        sources_json as sourcesJson, 
        mode, 
        image_thumb as imageThumb, 
        created_at as createdAt
       FROM chat_messages
       WHERE session_id = ?
       ORDER BY created_at ASC`
    )
    .all(sessionId) as Array<{
    id: string
    sessionId: string
    role: 'user' | 'assistant'
    content: string
    sourcesJson: string
    mode: ChatMode
    imageThumb: string | null
    createdAt: number
  }>

  return rows.map((r) => {
    let sources: SourceRef[] = []
    try {
      sources = JSON.parse(r.sourcesJson) as SourceRef[]
    } catch {
      sources = []
    }

    return {
      id: r.id,
      sessionId: r.sessionId,
      role: r.role,
      content: r.content,
      sources,
      mode: r.mode,
      imageThumb: r.imageThumb,
      createdAt: r.createdAt
    }
  })
}

export function setTitleIfEmpty(sessionId: string, title: string): void {
  const db = getDb()
  const session = getSessionById(sessionId)
  if (session && (session.title === 'Cuộc trò chuyện mới' || !session.title)) {
    const trimmedTitle = title.trim().slice(0, 40)
    if (trimmedTitle) {
      db.prepare('UPDATE chat_sessions SET title = ? WHERE id = ?').run(trimmedTitle, sessionId)
    }
  }
}

export function getRecent(sessionId: string, n: number): ChatMessage[] {
  const db = getDb()
  const rows = db
    .prepare(
      `SELECT 
        id, 
        session_id as sessionId, 
        role, 
        content, 
        sources_json as sourcesJson, 
        mode, 
        image_thumb as imageThumb, 
        created_at as createdAt
       FROM chat_messages
       WHERE session_id = ?
       ORDER BY created_at DESC
       LIMIT ?`
    )
    .all(sessionId, n) as Array<{
    id: string
    sessionId: string
    role: 'user' | 'assistant'
    content: string
    sourcesJson: string
    mode: ChatMode
    imageThumb: string | null
    createdAt: number
  }>

  // Đảo ngược lại để đảm bảo thứ tự thời gian tăng dần
  return rows.reverse().map((r) => {
    let sources: SourceRef[] = []
    try {
      sources = JSON.parse(r.sourcesJson) as SourceRef[]
    } catch {
      sources = []
    }

    return {
      id: r.id,
      sessionId: r.sessionId,
      role: r.role,
      content: r.content,
      sources,
      mode: r.mode,
      imageThumb: r.imageThumb,
      createdAt: r.createdAt
    }
  })
}
