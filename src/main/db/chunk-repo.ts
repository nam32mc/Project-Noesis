import type Database from 'better-sqlite3'
import { basename } from 'path'
import type { ChunkDraft } from '../core/chunker'
import type { Locator } from '@shared/types'

export interface ChunkRow {
  id: number
  fileId: string
  relPath: string
  fileName: string
  chunkIndex: number
  content: string
  heading: string
  pageStart: number
  pageEnd: number
  label: string
  locator: Locator
}

export function insertChunks(
  db: Database.Database,
  fileId: string,
  drafts: ChunkDraft[]
): number[] {
  const insertStmt = db.prepare(
    `INSERT INTO chunks (
      file_id, chunk_index, content, heading, page_start, page_end, label, locator_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )

  const insertedIds: number[] = []

  const transaction = db.transaction(() => {
    for (let i = 0; i < drafts.length; i++) {
      const d = drafts[i]
      const info = insertStmt.run(
        fileId,
        i,
        d.content.normalize('NFC'),
        d.heading.normalize('NFC'),
        d.pageStart,
        d.pageEnd,
        d.label,
        JSON.stringify(d.locator)
      )
      insertedIds.push(Number(info.lastInsertRowid))
    }
  })

  transaction()
  return insertedIds
}

export function deleteChunksOfFile(db: Database.Database, fileId: string): void {
  // Thứ tự bắt buộc: Xóa vector vec0 trước, sau đó xóa dòng trong chunks (trigger tự xóa chunks_fts)
  db.prepare(
    `DELETE FROM chunk_vectors 
     WHERE chunk_id IN (SELECT id FROM chunks WHERE file_id = ?)`
  ).run(fileId)

  db.prepare('DELETE FROM chunks WHERE file_id = ?').run(fileId)
}

export function getChunksByIds(db: Database.Database, ids: number[]): ChunkRow[] {
  if (ids.length === 0) return []

  const placeholders = ids.map(() => '?').join(',')
  const rows = db
    .prepare(
      `
      SELECT 
        c.id,
        c.file_id as fileId,
        f.rel_path as relPath,
        c.chunk_index as chunkIndex,
        c.content,
        c.heading,
        c.page_start as pageStart,
        c.page_end as pageEnd,
        c.label,
        c.locator_json as locatorJson
      FROM chunks c
      JOIN files f ON f.id = c.file_id
      WHERE c.id IN (${placeholders})
    `
    )
    .all(...ids) as Array<{
    id: number
    fileId: string
    relPath: string
    chunkIndex: number
    content: string
    heading: string
    pageStart: number
    pageEnd: number
    label: string
    locatorJson: string
  }>

  const rowMap = new Map<number, ChunkRow>()
  for (const r of rows) {
    let locator: Locator
    try {
      locator = JSON.parse(r.locatorJson) as Locator
    } catch {
      locator = { kind: 'pdf', pages: [] }
    }

    rowMap.set(r.id, {
      id: r.id,
      fileId: r.fileId,
      relPath: r.relPath,
      fileName: basename(r.relPath),
      chunkIndex: r.chunkIndex,
      content: r.content,
      heading: r.heading,
      pageStart: r.pageStart,
      pageEnd: r.pageEnd,
      label: r.label,
      locator
    })
  }

  // Giữ nguyên thứ tự theo ids truyền vào
  const result: ChunkRow[] = []
  for (const id of ids) {
    const item = rowMap.get(id)
    if (item) {
      result.push(item)
    }
  }

  return result
}

export function countByWorkspace(db: Database.Database, workspaceId: string): number {
  const row = db
    .prepare(
      `
      SELECT COUNT(*) as cnt
      FROM chunks c
      JOIN files f ON f.id = c.file_id
      WHERE f.workspace_id = ?
    `
    )
    .get(workspaceId) as { cnt: number } | undefined

  return row?.cnt ?? 0
}

export function getSampleChunksByFile(
  db: Database.Database,
  fileId: string,
  limit: number
): ChunkRow[] {
  if (limit <= 0) return []
  const candidates = db
    .prepare(
      `SELECT id, LENGTH(content) as len
       FROM chunks
       WHERE file_id = ?
       ORDER BY chunk_index ASC
       LIMIT ?`
    )
    .all(fileId, limit * 3) as { id: number; len: number }[]

  if (candidates.length === 0) return []
  const substantial = candidates.filter((c) => c.len >= 100)
  const pool = substantial.length >= limit ? substantial : candidates

  const step = Math.max(1, Math.floor(pool.length / limit))
  const pickedIds: number[] = []
  for (let i = 0; i < pool.length && pickedIds.length < limit; i += step) {
    pickedIds.push(pool[i].id)
  }
  return getChunksByIds(db, pickedIds)
}

export function getChunksByPageRange(
  db: Database.Database,
  fileId: string,
  fromPage: number,
  toPage: number,
  limit = 8
): ChunkRow[] {
  if (limit <= 0) return []
  const lo = Math.max(1, Math.floor(Math.min(fromPage, toPage)))
  const hi = Math.max(lo, Math.floor(Math.max(fromPage, toPage)))
  const rows = db
    .prepare(
      `SELECT id
       FROM chunks
       WHERE file_id = ? AND page_end >= ? AND page_start <= ?
       ORDER BY chunk_index ASC
       LIMIT ?`
    )
    .all(fileId, lo, hi, limit) as { id: number }[]
  return getChunksByIds(
    db,
    rows.map((r) => r.id)
  )
}

/**
 * Lấy tối đa `maxExtra` chunk liền kề (`chunk_index - 1` và `chunk_index + 1` cùng `file_id`)
 * cho danh sách `seedChunks`, trả về Map từ `seed.id -> ChunkRow[]`.
 */
export function getSiblingChunks(
  db: Database.Database,
  seedChunks: ChunkRow[],
  maxExtra: number,
  excludeIds?: Set<number>
): Map<number, ChunkRow[]> {
  const result = new Map<number, ChunkRow[]>()
  if (maxExtra <= 0 || seedChunks.length === 0) return result

  const seen = new Set<number>(excludeIds ?? [])
  for (const s of seedChunks) seen.add(s.id)

  const stmt = db.prepare(
    `SELECT id, chunk_index
     FROM chunks
     WHERE file_id = ? AND chunk_index IN (?, ?)
     ORDER BY chunk_index ASC`
  )

  let addedCount = 0
  for (const seed of seedChunks) {
    if (addedCount >= maxExtra) break
    const rows = stmt.all(seed.fileId, seed.chunkIndex - 1, seed.chunkIndex + 1) as {
      id: number
      chunk_index: number
    }[]
    const neededIds: number[] = []
    for (const r of rows) {
      if (addedCount >= maxExtra) break
      if (!seen.has(r.id)) {
        seen.add(r.id)
        neededIds.push(r.id)
        addedCount++
      }
    }
    if (neededIds.length > 0) {
      result.set(seed.id, getChunksByIds(db, neededIds))
    }
  }

  return result
}
