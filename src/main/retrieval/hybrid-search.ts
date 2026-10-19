import type Database from 'better-sqlite3'
import { SEARCH } from '@shared/constants'
import type { RetrievalMode } from '@shared/types'
import { ftsSearch } from './fts-store'
import { vecSearch } from './vector-store'
import { embedQuery } from '../ai/embedding'
import { rrf } from '../core/rrf'

export async function retrieveIds(
  db: Database.Database,
  workspaceId: string,
  query: string,
  mode: RetrievalMode,
  signal?: AbortSignal
): Promise<number[]> {
  const fts = mode === 'vector' ? [] : ftsSearch(db, workspaceId, query, SEARCH.ftsTopK)
  const vec =
    mode === 'bm25'
      ? []
      : vecSearch(
          db,
          workspaceId,
          await embedQuery(query, signal),
          SEARCH.vecTopK,
          SEARCH.vecOverfetch
        )

  if (mode === 'bm25') return fts.slice(0, SEARCH.fuseTopK)
  if (mode === 'vector') return vec.slice(0, SEARCH.fuseTopK)
  return rrf([fts, vec], SEARCH.rrfK, SEARCH.fuseTopK)
}
