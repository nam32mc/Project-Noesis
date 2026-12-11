import type Database from 'better-sqlite3'
import type { RetrievalMode } from '@shared/types'
import { SEARCH } from '@shared/constants'
import { getChunksByIds } from '../db/chunk-repo'
import type { ChunkRow } from '../db/chunk-repo'
import { retrieveIds } from './hybrid-search'
import { llmRerank } from '../ai/rerank'

export interface RetrieveRowsOpts {
  workspaceId: string
  query: string
  mode?: RetrievalMode // mặc định 'hybrid'
  rerank?: boolean // mặc định TẮT
  finalK?: number // mặc định SEARCH.finalTopK; eval đo MRR truyền SEARCH.fuseTopK
  fileId?: string // lọc cứng vào 1 file nếu đặt
  signal: AbortSignal
}

// Truy xuất dùng chung cho chat (rag-pipeline) và eval (run-eval) — plan W10-T1.
export async function retrieveRows(
  db: Database.Database,
  opts: RetrieveRowsOpts
): Promise<ChunkRow[]> {
  const mode = opts.mode ?? 'hybrid'
  const finalK = opts.finalK ?? SEARCH.finalTopK
  const ids = await retrieveIds(db, opts.workspaceId, opts.query, mode, opts.signal, opts.fileId)
  let rows = getChunksByIds(db, ids)
  if (opts.rerank && rows.length > 1) {
    rows = await llmRerank(opts.query, rows, opts.signal)
  }
  return rows.slice(0, finalK)
}
