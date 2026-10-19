import { randomUUID } from 'crypto'
import type Database from 'better-sqlite3'
import { getDb } from './connection'
import type { Workspace } from '@shared/types'

function removeVectorsOfWorkspace(db: Database.Database, workspaceId: string): void {
  db.prepare(
    `
    DELETE FROM chunk_vectors
    WHERE chunk_id IN (
      SELECT c.id FROM chunks c
      JOIN files f ON f.id = c.file_id
      WHERE f.workspace_id = ?
    )
  `
  ).run(workspaceId)
}

export function createWorkspace(name: string, rootPath: string): Workspace {
  const db = getDb()
  const id = randomUUID()
  const createdAt = Date.now()

  db.prepare(
    `
    INSERT INTO workspaces (id, name, root_path, created_at, last_indexed_at)
    VALUES (?, ?, ?, ?, NULL)
  `
  ).run(id, name, rootPath, createdAt)

  return {
    id,
    name,
    rootPath,
    createdAt,
    lastIndexedAt: null
  }
}

export function getWorkspaceById(id: string): Workspace | null {
  const db = getDb()
  const row = db
    .prepare(
      'SELECT id, name, root_path as rootPath, created_at as createdAt, last_indexed_at as lastIndexedAt FROM workspaces WHERE id = ?'
    )
    .get(id) as Workspace | undefined
  return row || null
}

export function getWorkspaceByRoot(rootPath: string): Workspace | null {
  const db = getDb()
  const row = db
    .prepare(
      'SELECT id, name, root_path as rootPath, created_at as createdAt, last_indexed_at as lastIndexedAt FROM workspaces WHERE root_path = ?'
    )
    .get(rootPath) as Workspace | undefined
  return row || null
}

export function listWorkspaces(): Workspace[] {
  const db = getDb()
  const rows = db
    .prepare(
      'SELECT id, name, root_path as rootPath, created_at as createdAt, last_indexed_at as lastIndexedAt FROM workspaces ORDER BY created_at DESC'
    )
    .all() as Workspace[]
  return rows
}

export function removeWorkspace(id: string): void {
  const db = getDb()
  db.transaction(() => {
    // vec0 không hỗ trợ ON DELETE CASCADE nên phải xoá thủ công
    removeVectorsOfWorkspace(db, id)
    db.prepare('DELETE FROM workspaces WHERE id = ?').run(id)
  })()
}

export function updateLastIndexedAt(id: string, timestamp: number): void {
  const db = getDb()
  db.prepare('UPDATE workspaces SET last_indexed_at = ? WHERE id = ?').run(timestamp, id)
}
