import { randomUUID } from 'crypto'
import { basename } from 'path'
import { getDb } from './connection'
import type { FileEntry, FileExt } from '@shared/types'

export function upsertScanned(
  workspaceId: string,
  relPath: string,
  ext: FileExt,
  sizeBytes: number,
  mtimeMs: number
): void {
  const db = getDb()
  const existing = db
    .prepare(
      'SELECT id, size_bytes, mtime_ms, status FROM files WHERE workspace_id = ? AND rel_path = ?'
    )
    .get(workspaceId, relPath) as
    { id: string; size_bytes: number; mtime_ms: number; status: string } | undefined

  if (!existing) {
    const id = randomUUID()
    db.prepare(
      `
      INSERT INTO files (id, workspace_id, rel_path, ext, size_bytes, mtime_ms, content_hash, status, error_msg, page_count)
      VALUES (?, ?, ?, ?, ?, ?, NULL, 'pending', NULL, NULL)
    `
    ).run(id, workspaceId, relPath, ext, sizeBytes, mtimeMs)
  } else {
    // Nếu size hoặc mtime thay đổi thì đánh dấu pending để index lại
    const changed = existing.size_bytes !== sizeBytes || existing.mtime_ms !== mtimeMs
    if (changed) {
      db.prepare(
        `
        UPDATE files
        SET size_bytes = ?, mtime_ms = ?, status = 'pending', content_hash = NULL
        WHERE id = ?
      `
      ).run(sizeBytes, mtimeMs, existing.id)
    } else {
      db.prepare(
        `
        UPDATE files
        SET size_bytes = ?, mtime_ms = ?
        WHERE id = ?
      `
      ).run(sizeBytes, mtimeMs, existing.id)
    }
  }
}

export function listFilesByWorkspace(workspaceId: string): FileEntry[] {
  const db = getDb()
  const rows = db
    .prepare(
      `
      SELECT 
        f.id,
        f.workspace_id as workspaceId,
        f.rel_path as relPath,
        f.ext,
        f.size_bytes as sizeBytes,
        f.status,
        f.error_msg as errorMsg,
        f.page_count as pageCount,
        (SELECT COUNT(*) FROM chunks c WHERE c.file_id = f.id) as chunkCount
      FROM files f
      WHERE f.workspace_id = ?
      ORDER BY f.rel_path ASC
    `
    )
    .all(workspaceId) as Array<Omit<FileEntry, 'name'>>

  return rows.map((r) => ({
    ...r,
    name: basename(r.relPath)
  }))
}

export function getFileById(fileId: string): (FileEntry & { rootPath: string }) | null {
  const db = getDb()
  const row = db
    .prepare(
      `
      SELECT 
        f.id,
        f.workspace_id as workspaceId,
        f.rel_path as relPath,
        f.ext,
        f.size_bytes as sizeBytes,
        f.status,
        f.error_msg as errorMsg,
        f.page_count as pageCount,
        (SELECT COUNT(*) FROM chunks c WHERE c.file_id = f.id) as chunkCount,
        w.root_path as rootPath
      FROM files f
      JOIN workspaces w ON w.id = f.workspace_id
      WHERE f.id = ?
    `
    )
    .get(fileId) as (Omit<FileEntry, 'name'> & { rootPath: string }) | undefined

  if (!row) return null
  return {
    ...row,
    name: basename(row.relPath)
  }
}

export function deleteMissingFiles(workspaceId: string, existingRelPaths: string[]): void {
  const db = getDb()
  const dbFiles = db
    .prepare('SELECT id, rel_path FROM files WHERE workspace_id = ?')
    .all(workspaceId) as { id: string; rel_path: string }[]

  const existingSet = new Set(existingRelPaths)
  const missingFiles = dbFiles.filter((f) => !existingSet.has(f.rel_path))

  if (missingFiles.length === 0) return

  db.transaction(() => {
    for (const f of missingFiles) {
      // 1. Xóa vectors từ vec0
      db.prepare(
        `
        DELETE FROM chunk_vectors
        WHERE chunk_id IN (SELECT id FROM chunks WHERE file_id = ?)
      `
      ).run(f.id)

      // 2. Xóa chunks (trigger sẽ tự xóa chunks_fts)
      db.prepare('DELETE FROM chunks WHERE file_id = ?').run(f.id)

      // 3. Xóa file
      db.prepare('DELETE FROM files WHERE id = ?').run(f.id)
    }
  })()
}
