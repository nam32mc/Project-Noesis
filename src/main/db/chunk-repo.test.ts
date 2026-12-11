import { describe, it, expect, beforeEach } from 'vitest'
import Database from 'better-sqlite3'
import * as sqliteVec from 'sqlite-vec'
import { MIGRATIONS } from './migrations'
import { insertChunks, getChunksByIds, getSiblingChunks } from './chunk-repo'
import { ftsSearch } from '../retrieval/fts-store'
import { vecInsertMany, vecSearch } from '../retrieval/vector-store'
import { l2normalize } from '../core/vec-math'

function makeEmbedding(seed: number): Float32Array {
  const arr = new Array<number>(768).fill(0)
  arr[seed % 768] = 1
  return l2normalize(arr)
}

function createTestDb(): Database.Database {
  const db = new Database(':memory:')
  sqliteVec.load(db)
  db.pragma('foreign_keys = ON')
  for (const sql of MIGRATIONS) {
    db.exec(sql)
  }
  db.prepare(
    `INSERT INTO workspaces (id, name, root_path, created_at) VALUES ('ws-1', 'Test WS', '/tmp/ws', 1)`
  ).run()
  db.prepare(
    `INSERT INTO files (id, workspace_id, rel_path, ext, size_bytes, mtime_ms, status, page_count)
     VALUES ('f-1', 'ws-1', '07_Gauss.pdf', 'pdf', 100, 1, 'indexed', 5),
            ('f-2', 'ws-1', '08_Cholesky.pdf', 'pdf', 100, 1, 'indexed', 5)`
  ).run()
  return db
}

describe('chunk-repo siblings and single-file filtering', () => {
  let db: Database.Database

  beforeEach(() => {
    db = createTestDb()
  })

  it('fetches adjacent sibling chunks and respects single-file FTS & vector filtering', () => {
    const ids1 = insertChunks(db, 'f-1', [
      { content: 'Phần đầu định lý khử Gauss', heading: '1', pageStart: 1, pageEnd: 1, label: 'Trang 1', locator: { kind: 'pdf', pages: [] } },
      { content: 'Bước chọn phần tử trụ a_pq khác 0', heading: '1', pageStart: 1, pageEnd: 1, label: 'Trang 1', locator: { kind: 'pdf', pages: [] } },
      { content: 'Hệ quả tiếp theo của phép khử Gauss', heading: '1', pageStart: 2, pageEnd: 2, label: 'Trang 2', locator: { kind: 'pdf', pages: [] } }
    ])
    const ids2 = insertChunks(db, 'f-2', [
      { content: 'Phương pháp phân tích Cholesky đối xứng dương', heading: '2', pageStart: 1, pageEnd: 1, label: 'Trang 1', locator: { kind: 'pdf', pages: [] } }
    ])

    vecInsertMany(db, [
      { chunkId: ids1[0], vec: makeEmbedding(10) },
      { chunkId: ids1[1], vec: makeEmbedding(1) },
      { chunkId: ids1[2], vec: makeEmbedding(11) },
      { chunkId: ids2[0], vec: makeEmbedding(1) }
    ])

    // Sibling expansion around ids1[1] (chunkIndex=1)
    const seed = getChunksByIds(db, [ids1[1]])
    const siblingMap = getSiblingChunks(db, seed, 2)
    expect(siblingMap.get(ids1[1])?.map((c) => c.id)).toEqual([ids1[0], ids1[2]])

    // Single-file FTS filter
    const ftsF1 = ftsSearch(db, 'ws-1', 'Cholesky', 10, 'f-1')
    expect(ftsF1).toEqual([])
    const ftsF2 = ftsSearch(db, 'ws-1', 'Cholesky', 10, 'f-2')
    expect(ftsF2).toEqual([ids2[0]])

    // Single-file exact cosine vector filter
    const vecF1 = vecSearch(db, 'ws-1', makeEmbedding(1), 5, 100, 0.65, 'f-1')
    expect(vecF1).toEqual([ids1[1]])
    const vecF2 = vecSearch(db, 'ws-1', makeEmbedding(1), 5, 100, 0.65, 'f-2')
    expect(vecF2).toEqual([ids2[0]])
  })
})
