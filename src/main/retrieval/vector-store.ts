import type Database from 'better-sqlite3'
import { SEARCH } from '@shared/constants'
import { toBuffer } from '../core/vec-math'

export function getVectorTableDim(db: Database.Database): number | null {
  const row = db
    .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'chunk_vectors'")
    .get() as { sql?: string } | undefined
  const m = row?.sql?.match(/FLOAT\[(\d+)\]/i)
  return m ? Number(m[1]) : null
}

export function ensureVectorTableDim(db: Database.Database, dim: number): void {
  const cur = getVectorTableDim(db)
  if (cur === dim) return
  db.exec('DROP TABLE IF EXISTS chunk_vectors;')
  db.exec(
    `CREATE VIRTUAL TABLE chunk_vectors USING vec0(chunk_id INTEGER PRIMARY KEY, embedding FLOAT[${dim}] distance_metric=cosine);`
  )
}

export function vecInsertMany(
  db: Database.Database,
  items: { chunkId: number; vec: Float32Array }[]
): void {
  if (items.length === 0) return
  const dim = items[0].vec.length
  const transaction = db.transaction(() => {
    ensureVectorTableDim(db, dim)
    const st = db.prepare('INSERT INTO chunk_vectors(chunk_id, embedding) VALUES (?, ?)')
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
  overfetch: number,
  maxDistance: number = SEARCH.vecMaxDistance
): number[] {
  const dim = getVectorTableDim(db)
  if (dim !== null && dim !== q.length) {
    return []
  }

  const rows = db
    .prepare(
      'SELECT chunk_id, distance FROM chunk_vectors WHERE embedding MATCH ? AND k = ? ORDER BY distance'
    )
    .all(toBuffer(q), overfetch) as { chunk_id: number | bigint; distance: number }[]

  const ids = rows.filter((r) => r.distance <= maxDistance).map((r) => Number(r.chunk_id))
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
