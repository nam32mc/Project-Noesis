/**
 * ===================================================================================
 * HYBRID SEARCH + RRF FUSION (electron-services/retrieval/hybrid-search.ts)
 * ===================================================================================
 * Kết hợp BM25 keyword search + Vector semantic search qua Reciprocal Rank Fusion (RRF).
 *
 * Vì sao Hybrid Search tốt hơn đơn thuần:
 *  - BM25 Top-20 giỏi khớp từ khoá chính xác (tên định lý, ký hiệu, code)
 *  - Vector Top-20 giỏi tìm ngữ nghĩa/paraphrase
 *  - RRF gộp cả hai danh sách → Top-20 balanced
 *
 * RRF Formula: score(d) = Σ 1 / (k + rank_i(d))
 *   Với k=60 (Cormack 2009), rank_i là thứ hạng document d trong danh sách i.
 *
 * Pipeline đầy đủ:
 *   BM25(query) → [top20]
 *   VectorSearch(query) → [top20]
 *   RRF → merged [top20]
 *   (Optional) PythonSidecar Rerank → [top5]  ← sẽ thêm ở giai đoạn sau
 * ===================================================================================
 */

import { getDb } from '../db/connection'
import { generateEmbedding } from '../indexing/embedding'
import { SearchResult } from '../indexing/vector-store'
import {
  BM25Document,
  BM25Result,
  getBM25Engine,
  isWorkspaceIndexed,
  markWorkspaceIndexed,
  resetBM25Engine
} from './bm25-engine'

const RRF_K = 60

/**
 * Load tất cả chunks của workspace vào BM25 engine (lazy initialization)
 */
async function ensureBM25Indexed(workspaceId: string): Promise<void> {
  if (isWorkspaceIndexed(workspaceId)) return

  const db = getDb()
  const rows = db
    .prepare(
      `SELECT id, file_id, workspace_id, content, page_num, slide_title, bbox_json, created_at
       FROM chunks WHERE workspace_id = ?`
    )
    .all(workspaceId) as BM25Document[]

  const engine = getBM25Engine()
  engine.indexDocuments(rows)
  markWorkspaceIndexed(workspaceId)
  console.log(`[HybridSearch] BM25 indexed ${rows.length} chunks for workspace ${workspaceId}`)
}

/**
 * Vector search (cosine similarity qua sqlite-vec)
 */
async function vectorSearch(
  workspaceId: string,
  queryEmbedding: Float32Array,
  limit: number
): Promise<SearchResult[]> {
  const db = getDb()

  const stmt = db.prepare(`
    SELECT
      c.id, c.file_id, c.workspace_id, c.content, c.page_num, c.slide_title, c.bbox_json, c.created_at,
      vec_distance_cosine(e.embedding, ?) as distance
    FROM chunk_embeddings e
    JOIN chunks c ON c.rowid = e.chunk_rowid
    WHERE c.workspace_id = ?
    ORDER BY distance ASC
    LIMIT ?
  `)

  const rows = stmt.all(queryEmbedding, workspaceId, limit) as any[]

  return rows.map((row) => ({
    id: row.id,
    file_id: row.file_id,
    workspace_id: row.workspace_id,
    content: row.content,
    page_num: row.page_num,
    slide_title: row.slide_title,
    bbox_json: row.bbox_json,
    created_at: row.created_at,
    score: 1.0 - row.distance
  }))
}

/**
 * Reciprocal Rank Fusion — gộp 2 danh sách kết quả
 */
function rrfFusion(
  bm25Results: BM25Result[],
  vectorResults: SearchResult[],
  k: number = RRF_K
): SearchResult[] {
  const scoreMap = new Map<string, { doc: SearchResult; rrf: number }>()

  // Thêm điểm RRF từ BM25
  bm25Results.forEach((doc, rank) => {
    const rrf = 1 / (k + rank + 1)
    scoreMap.set(doc.id, {
      doc: { ...doc, score: rrf },
      rrf
    })
  })

  // Cộng thêm điểm RRF từ Vector Search
  vectorResults.forEach((doc, rank) => {
    const rrf = 1 / (k + rank + 1)
    const existing = scoreMap.get(doc.id)
    if (existing) {
      existing.rrf += rrf
      existing.doc.score = existing.rrf
    } else {
      scoreMap.set(doc.id, {
        doc: { ...doc, score: rrf },
        rrf
      })
    }
  })

  // Sắp xếp theo RRF score
  return Array.from(scoreMap.values())
    .sort((a, b) => b.rrf - a.rrf)
    .map((item) => item.doc)
}

/**
 * Hybrid Search chính: BM25 + Vector → RRF → Top-K
 * @param workspaceId  Workspace ID hiện tại
 * @param query        Câu hỏi của sinh viên
 * @param topK         Số chunks trả về (default 5 cho LLM context)
 * @param candidateK   Số candidates mỗi method trước khi fuse (default 20)
 */
export async function hybridSearch(
  workspaceId: string,
  query: string,
  topK = 5,
  candidateK = 20
): Promise<SearchResult[]> {
  try {
    // Chạy song song BM25 indexing + embedding generation
    const [, queryEmbedding] = await Promise.all([
      ensureBM25Indexed(workspaceId),
      generateEmbedding(query)
    ])

    // Chạy song song BM25 search + vector search
    const engine = getBM25Engine()
    const [bm25Results, vectorResults] = await Promise.all([
      Promise.resolve(engine.search(query, candidateK)),
      vectorSearch(workspaceId, queryEmbedding, candidateK)
    ])

    console.log(
      `[HybridSearch] BM25: ${bm25Results.length} hits, Vector: ${vectorResults.length} hits`
    )

    // Nếu một trong hai rỗng, fallback sang cái còn lại
    if (bm25Results.length === 0) return vectorResults.slice(0, topK)
    if (vectorResults.length === 0) return bm25Results.slice(0, topK) as unknown as SearchResult[]

    // RRF Fusion
    const fused = rrfFusion(bm25Results, vectorResults)
    console.log(`[HybridSearch] After RRF: ${fused.length} chunks, returning top ${topK}`)

    return fused.slice(0, topK)
  } catch (error) {
    console.error('[HybridSearch] Error:', error)
    throw error
  }
}

/**
 * Gọi khi user mở workspace mới để reset BM25 index
 */
export function invalidateBM25Cache(): void {
  resetBM25Engine()
  console.log('[HybridSearch] BM25 cache invalidated.')
}
