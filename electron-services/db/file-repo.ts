import { getDb } from './connection'
import { IndexedFile } from '../../src/types/workspace'

export interface FileToInsert {
  filename: string
  file_type: 'pdf' | 'pptx' | 'docx'
  file_path: string
  total_pages?: number
}

export function saveIndexedFiles(workspaceId: string, files: FileToInsert[]): IndexedFile[] {
  const db = getDb()
  const results: IndexedFile[] = []
  const now = Date.now()

  const insertStmt = db.prepare(`
    INSERT INTO indexed_files (id, workspace_id, filename, file_type, file_path, total_pages, chunk_count, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      filename = excluded.filename,
      total_pages = excluded.total_pages
  `)

  const selectExistingStmt = db.prepare(`
    SELECT id, workspace_id, filename, file_type, file_path, total_pages, chunk_count
    FROM indexed_files
    WHERE workspace_id = ? AND file_path = ?
  `)

  const transaction = db.transaction((fileList: FileToInsert[]) => {
    for (const f of fileList) {
      const normalizedPath = f.file_path.replace(/\\/g, '/')
      const existing = selectExistingStmt.get(workspaceId, normalizedPath) as
        IndexedFile | undefined

      if (existing) {
        results.push(existing)
      } else {
        const id = `file_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`
        const totalPages = f.total_pages || 1
        insertStmt.run(id, workspaceId, f.filename, f.file_type, normalizedPath, totalPages, 0, now)
        results.push({
          id,
          workspace_id: workspaceId,
          filename: f.filename,
          file_type: f.file_type,
          file_path: normalizedPath,
          total_pages: totalPages,
          chunk_count: 0
        })
      }
    }
  })

  transaction(files)
  return results
}

export function getFilesByWorkspace(workspaceId: string): IndexedFile[] {
  const db = getDb()
  return db
    .prepare(
      `
      SELECT id, workspace_id, filename, file_type, file_path, total_pages, chunk_count
      FROM indexed_files
      WHERE workspace_id = ?
      ORDER BY filename ASC
    `
    )
    .all(workspaceId) as IndexedFile[]
}

export function getFileById(id: string): IndexedFile | null {
  const db = getDb()
  const file = db
    .prepare(
      `
      SELECT id, workspace_id, filename, file_type, file_path, total_pages, chunk_count
      FROM indexed_files
      WHERE id = ?
    `
    )
    .get(id) as IndexedFile | undefined
  return file || null
}

export function updateFilePageCount(id: string, totalPages: number): void {
  const db = getDb()
  db.prepare('UPDATE indexed_files SET total_pages = ? WHERE id = ?').run(totalPages, id)
}

export function updateFileChunkCount(id: string, chunkCount: number): void {
  const db = getDb()
  db.prepare('UPDATE indexed_files SET chunk_count = ? WHERE id = ?').run(chunkCount, id)
}

export function deleteFile(id: string): void {
  const db = getDb()
  db.prepare('DELETE FROM indexed_files WHERE id = ?').run(id)
}
