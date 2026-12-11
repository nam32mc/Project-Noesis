import type Database from 'better-sqlite3'
import { SEARCH } from '@shared/constants'
import type { RetrievalMode } from '@shared/types'
import { ftsSearch } from './fts-store'
import { vecSearch } from './vector-store'
import { embedQuery } from '../ai/embedding'
import { rrf } from '../core/rrf'

// Cache embedding truy vấn theo câu hỏi — eval chạy 1 câu × nhiều mode không embed lại
// (plan W10-T2). Đổi model embedding phải xoá (settings:setModels gọi clearQueryVecCache).
const queryVecCache = new Map<string, Float32Array>()

export function clearQueryVecCache(): void {
  queryVecCache.clear()
}

export async function retrieveIds(
  db: Database.Database,
  workspaceId: string,
  query: string,
  mode: RetrievalMode,
  signal?: AbortSignal,
  fileId?: string
): Promise<number[]> {
  const fts = mode === 'vector' ? [] : ftsSearch(db, workspaceId, query, SEARCH.ftsTopK, fileId)
  if (mode === 'bm25') return fts.slice(0, SEARCH.fuseTopK)

  let qv = queryVecCache.get(query)
  if (!qv) {
    qv = await embedQuery(query, signal)
    if (queryVecCache.size > 300) queryVecCache.clear()
    queryVecCache.set(query, qv)
  }

  const vec = vecSearch(
    db,
    workspaceId,
    qv,
    SEARCH.vecTopK,
    SEARCH.vecOverfetch,
    SEARCH.vecMaxDistance,
    fileId
  )
  if (mode === 'vector') return vec.slice(0, SEARCH.fuseTopK)

  return rrf([fts, vec], SEARCH.rrfK, SEARCH.fuseTopK, [SEARCH.bm25Weight, SEARCH.vecWeight])
}
