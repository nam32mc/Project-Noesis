import type Database from 'better-sqlite3'
import { buildFtsQuery } from '../core/fts-query'

export function ftsSearch(
  db: Database.Database,
  workspaceId: string,
  query: string,
  limit: number,
  fileId?: string
): number[] {
  const q = buildFtsQuery(query)
  if (!q) return []

  const rows = fileId
    ? (db
        .prepare(
          `SELECT c.id AS id
           FROM chunks_fts
           JOIN chunks c ON c.id = chunks_fts.rowid
           JOIN files f ON f.id = c.file_id
           WHERE chunks_fts MATCH ? AND f.workspace_id = ? AND c.file_id = ?
           ORDER BY bm25(chunks_fts)
           LIMIT ?`
        )
        .all(q, workspaceId, fileId, limit) as { id: number }[])
    : (db
        .prepare(
          `SELECT c.id AS id
           FROM chunks_fts
           JOIN chunks c ON c.id = chunks_fts.rowid
           JOIN files f ON f.id = c.file_id
           WHERE chunks_fts MATCH ? AND f.workspace_id = ?
           ORDER BY bm25(chunks_fts)
           LIMIT ?`
        )
        .all(q, workspaceId, limit) as { id: number }[])

  return rows.map((r) => r.id)
}
