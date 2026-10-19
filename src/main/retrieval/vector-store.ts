import type Database from 'better-sqlite3'
import { toBuffer } from '../core/vec-math'

export function vecInsertMany(
  db: Database.Database,
  items: { chunkId: number; vec: Float32Array }[]
): void {
  const st = db.prepare('INSERT INTO chunk_vectors(chunk_id, embedding) VALUES (?, ?)')
  const transaction = db.transaction(() => {
    for (const it of items) {
      // BigInt là bắt buộc đối với sqlite-vec
      st.run(BigInt(it.chunkId), toBuffer(it.vec))
    }
  })
  transaction()
}

export function vecSearch(
  db: Database.Database,
  workspaceId: string,
  q: Float32Array,
  limit: number,
  overfetch: number
): number[] {
  const rows = db
    .prepare(
      'SELECT chunk_id FROM chunk_vectors WHERE embedding MATCH ? AND k = ? ORDER BY distance'
    )
    .all(toBuffer(q), overfetch) as { chunk_id: number | bigint }[]

  const ids = rows.map((r) => Number(r.chunk_id))
  if (ids.length === 0) return []

  const placeholders = ids.map(() => '?').join(',')
  const okRows = db
    .prepare(
      `SELECT c.id AS id 
       FROM chunks c 
       JOIN files f ON f.id = c.file_id 
       WHERE f.workspace_id = ? AND c.id IN (${placeholders})`
    )
    .all(workspaceId, ...ids) as { id: number }[]

  const ok = new Set(okRows.map((r) => r.id))
  return ids.filter((id) => ok.has(id)).slice(0, limit) // giữ thứ tự gần -> xa
}
