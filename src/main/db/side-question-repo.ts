import { randomUUID } from 'crypto'
import type Database from 'better-sqlite3'
import { getDb } from './connection'
import type { SideQuestionAnchor, SideQuestionMessage, SideQuestionThread } from '@shared/types'

interface SideQuestionRow {
  id: string
  workspace_id: string
  anchor_json: string
  image_base64: string | null
  created_at: number
  updated_at: number
}

interface SideQuestionMsgRow {
  id: string
  thread_id: string
  role: 'user' | 'assistant'
  content: string
  created_at: number
}

export interface StoredSideQuestion extends SideQuestionThread {
  imageBase64: string | null
}

function getTargetMeta(anchor: SideQuestionAnchor): { targetId: string | null; page: number | null } {
  if (anchor.kind === 'chat') {
    return { targetId: anchor.messageId, page: null }
  }
  if (anchor.kind === 'pdf-text' || anchor.kind === 'pdf-image') {
    return { targetId: anchor.fileId, page: anchor.page }
  }
  return { targetId: anchor.fileId ?? null, page: anchor.page ?? null }
}

function hydrateThread(row: SideQuestionRow, msgs: SideQuestionMsgRow[]): StoredSideQuestion {
  const anchor = JSON.parse(row.anchor_json) as SideQuestionAnchor
  const messages: SideQuestionMessage[] = msgs.map((m) => ({
    id: m.id,
    threadId: m.thread_id,
    role: m.role,
    content: m.content,
    createdAt: m.created_at
  }))
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    anchor,
    messages,
    status: 'done',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    imageBase64: row.image_base64
  }
}

export function listSideQuestions(
  workspaceId: string,
  db: Database.Database = getDb()
): SideQuestionThread[] {
  const rows = db
    .prepare(
      `SELECT id, workspace_id, anchor_json, image_base64, created_at, updated_at
       FROM side_questions
       WHERE workspace_id = ?
       ORDER BY updated_at DESC`
    )
    .all(workspaceId) as SideQuestionRow[]

  if (rows.length === 0) return []

  const msgStmt = db.prepare(
    `SELECT id, thread_id, role, content, created_at
     FROM side_question_messages
     WHERE thread_id = ?
     ORDER BY created_at ASC`
  )

  return rows.map((row) => {
    const msgs = msgStmt.all(row.id) as SideQuestionMsgRow[]
    const full = hydrateThread(row, msgs)
    return {
      id: full.id,
      workspaceId: full.workspaceId,
      anchor: full.anchor,
      messages: full.messages,
      status: full.status,
      createdAt: full.createdAt,
      updatedAt: full.updatedAt
    }
  })
}

export function getSideQuestion(
  threadId: string,
  db: Database.Database = getDb()
): StoredSideQuestion | null {
  const row = db
    .prepare(
      `SELECT id, workspace_id, anchor_json, image_base64, created_at, updated_at
       FROM side_questions
       WHERE id = ?`
    )
    .get(threadId) as SideQuestionRow | undefined
  if (!row) return null

  const msgs = db
    .prepare(
      `SELECT id, thread_id, role, content, created_at
       FROM side_question_messages
       WHERE thread_id = ?
       ORDER BY created_at ASC`
    )
    .all(threadId) as SideQuestionMsgRow[]

  return hydrateThread(row, msgs)
}

export function createSideQuestion(
  data: {
    workspaceId: string
    anchor: SideQuestionAnchor
    question: string
    imageBase64?: string
  },
  db: Database.Database = getDb()
): SideQuestionThread {
  const threadId = randomUUID()
  const msgId = randomUUID()
  const now = Date.now()
  const { targetId, page } = getTargetMeta(data.anchor)

  db.transaction(() => {
    db.prepare(
      `INSERT INTO side_questions (
        id, workspace_id, anchor_kind, target_id, page, anchor_json, image_base64, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      threadId,
      data.workspaceId,
      data.anchor.kind,
      targetId,
      page,
      JSON.stringify(data.anchor),
      data.imageBase64 ?? null,
      now,
      now
    )

    db.prepare(
      `INSERT INTO side_question_messages (id, thread_id, role, content, created_at)
       VALUES (?, ?, 'user', ?, ?)`
    ).run(msgId, threadId, data.question, now)
  })()

  return {
    id: threadId,
    workspaceId: data.workspaceId,
    anchor: data.anchor,
    messages: [
      {
        id: msgId,
        threadId,
        role: 'user',
        content: data.question,
        createdAt: now
      }
    ],
    status: 'loading',
    createdAt: now,
    updatedAt: now
  }
}

export function addSideQuestionMessage(
  data: {
    threadId: string
    role: 'user' | 'assistant'
    content: string
  },
  db: Database.Database = getDb()
): SideQuestionMessage {
  const id = randomUUID()
  const now = Date.now()

  db.transaction(() => {
    db.prepare(
      `INSERT INTO side_question_messages (id, thread_id, role, content, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(id, data.threadId, data.role, data.content, now)

    db.prepare('UPDATE side_questions SET updated_at = ? WHERE id = ?').run(now, data.threadId)
  })()

  return {
    id,
    threadId: data.threadId,
    role: data.role,
    content: data.content,
    createdAt: now
  }
}

export function deleteSideQuestion(threadId: string, db: Database.Database = getDb()): void {
  db.prepare('DELETE FROM side_questions WHERE id = ?').run(threadId)
}
