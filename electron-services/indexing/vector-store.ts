/**
 * ===================================================================================
 * VECTOR STORE RETRIEVAL (electron-services/indexing/vector-store.ts)
 * ===================================================================================
 * Vai trò:
 *  - Thực hiện tìm kiếm tương đồng vector (Cosine Similarity) trực tiếp trong SQLite.
 *  - Sử dụng extension `sqlite-vec` (hàm vec_distance_cosine).
 * 
 * Nguyên lý toán học:
 *  - Khoảng cách Cosine (Cosine Distance) = 1 - Cosine Similarity.
 *  - Khoảng cách càng nhỏ (tiệm cận 0) thì nội dung ngữ nghĩa càng giống nhau.
 *  - Điểm tương đồng trả về cho ứng dụng: Score = 1.0 - distance (tiệm cận 1.0 là khớp nhất).
 * ===================================================================================
 */

import { getDb } from '../db/connection'
import { generateEmbedding } from './embedding'
import { ChunkRecord } from '../db/chunk-repo'

export interface SearchResult extends ChunkRecord {
  score: number // Điểm độ tương đồng (0.0 -> 1.0)
}

/**
 * Tìm kiếm các chunk liên quan nhất với câu hỏi của người dùng
 * @param workspaceId ID workspace hiện tại để giới hạn phạm vi tìm kiếm
 * @param query Câu hỏi người dùng nhập vào
 * @param limit Số lượng chunk tối đa muốn lấy (mặc định 20)
 */
export async function searchVectorStore(workspaceId: string, query: string, limit = 20): Promise<SearchResult[]> {
  const db = getDb()

  // 1. Chuyển câu hỏi (text) thành vector 768 chiều
  const queryEmbedding = await generateEmbedding(query)
  
  // 2. Truy vấn SQL kết hợp bảng chunk và bảng ảo chunk_embeddings (sqlite-vec)
  // vec_distance_cosine(e.embedding, ?) tính khoảng cách góc giữa 2 vector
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

  // The sqlite-vec uses distance, so smaller is better
  const rows = stmt.all(queryEmbedding, workspaceId, limit) as any[]

  return rows.map(row => ({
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
