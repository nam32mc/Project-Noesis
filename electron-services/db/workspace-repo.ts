import { getDb } from './connection'
import { Workspace } from '../../src/types/workspace'

export function createOrGetWorkspace(folderPath: string, folderName?: string): Workspace {
  const db = getDb()
  const normalizedPath = folderPath.replace(/\\/g, '/')
  const name = folderName || normalizedPath.split('/').pop() || 'Workspace'

  // Check if workspace already exists
  const existing = db
    .prepare('SELECT id, name, path, created_at, last_indexed FROM workspaces WHERE path = ?')
    .get(normalizedPath) as Workspace | undefined

  if (existing) {
    return existing
  }

  const id = `ws_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`
  const now = Date.now()

  db.prepare(
    `
    INSERT INTO workspaces (id, name, path, created_at, last_indexed)
    VALUES (?, ?, ?, ?, ?)
  `
  ).run(id, name, normalizedPath, now, 0)

  return {
    id,
    name,
    path: normalizedPath,
    created_at: now,
    last_indexed: 0
  }
}

export function getWorkspaceById(id: string): Workspace | null {
  const db = getDb()
  const ws = db
    .prepare('SELECT id, name, path, created_at, last_indexed FROM workspaces WHERE id = ?')
    .get(id) as Workspace | undefined
  return ws || null
}

export function getAllWorkspaces(): Workspace[] {
  const db = getDb()
  return db
    .prepare(
      'SELECT id, name, path, created_at, last_indexed FROM workspaces ORDER BY created_at DESC'
    )
    .all() as Workspace[]
}

export function updateWorkspaceLastIndexed(id: string): void {
  const db = getDb()
  db.prepare('UPDATE workspaces SET last_indexed = ? WHERE id = ?').run(Date.now(), id)
}

export function deleteWorkspace(id: string): void {
  const db = getDb()
  db.prepare('DELETE FROM workspaces WHERE id = ?').run(id)
}
