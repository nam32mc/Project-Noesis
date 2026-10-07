import { getDb } from './connection'

export interface ChunkRecord {
  id: string
  file_id: string
  workspace_id: string
  content: string
  page_num: number
  slide_title?: string
  bbox_json?: string
  created_at: number
}

export const chunkRepo = {
  insertChunk(chunk: ChunkRecord, embedding: Float32Array): void {
    const db = getDb()
    
    // Insert into chunks table
    const insertChunkStmt = db.prepare(`
      INSERT INTO chunks (id, file_id, workspace_id, content, page_num, slide_title, bbox_json, created_at)
      VALUES (@id, @file_id, @workspace_id, @content, @page_num, @slide_title, @bbox_json, @created_at)
    `)
    
    // Get rowid
    const info = insertChunkStmt.run({
      id: chunk.id,
      file_id: chunk.file_id,
      workspace_id: chunk.workspace_id,
      content: chunk.content,
      page_num: chunk.page_num,
      slide_title: chunk.slide_title || null,
      bbox_json: chunk.bbox_json || null,
      created_at: chunk.created_at
    })
    
    // Insert into vec0 table using the chunk_rowid
    const insertEmbeddingStmt = db.prepare(`
      INSERT INTO chunk_embeddings (chunk_rowid, embedding)
      VALUES (?, ?)
    `)
    
    insertEmbeddingStmt.run(BigInt(info.lastInsertRowid), embedding)
  },

  deleteByWorkspace(workspaceId: string): void {
    const db = getDb()
    
    // Delete embeddings first. SQLite vec doesn't natively support ON DELETE CASCADE from a rowid reference easily.
    const deleteEmbeddingsStmt = db.prepare(`
      DELETE FROM chunk_embeddings 
      WHERE chunk_rowid IN (
        SELECT rowid FROM chunks WHERE workspace_id = ?
      )
    `)
    deleteEmbeddingsStmt.run(workspaceId)
    
    // Delete chunks
    const deleteChunksStmt = db.prepare(`
      DELETE FROM chunks WHERE workspace_id = ?
    `)
    deleteChunksStmt.run(workspaceId)
  },
  
  deleteByFileId(fileId: string): void {
    const db = getDb()
    const deleteEmbeddingsStmt = db.prepare(`
      DELETE FROM chunk_embeddings 
      WHERE chunk_rowid IN (
        SELECT rowid FROM chunks WHERE file_id = ?
      )
    `)
    deleteEmbeddingsStmt.run(fileId)
    
    const deleteChunksStmt = db.prepare(`
      DELETE FROM chunks WHERE file_id = ?
    `)
    deleteChunksStmt.run(fileId)
  }
}
