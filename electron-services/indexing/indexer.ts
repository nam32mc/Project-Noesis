/**
 * ===================================================================================
 * INDEXING PIPELINE (electron-services/indexing/indexer.ts)
 * ===================================================================================
 * Vai trò:
 *  - Đây là "trái tim" của quy trình nạp tài liệu vào bộ nhớ vector của Noesis.
 *  - Pipeline gồm 4 bước tuần tự:
 *      1. PARSE: Đọc nội dung file thô (PDF qua pdfjs, PPTX qua pptx2json, DOCX qua mammoth).
 *      2. CHUNK: Cắt văn bản thành các đoạn nhỏ (mỗi đoạn ~500 tokens, có overlap 50 tokens).
 *      3. EMBED: Gọi mô hình embedding (Gemini hoặc Local Ollama/LM Studio) để biến đoạn text thành vector 768 chiều.
 *      4. STORE: Lưu văn bản vào bảng `chunks` và vector vào bảng ảo `chunk_embeddings` (sqlite-vec).
 * ===================================================================================
 */

import { parsePdfDocument } from '../parsers/pdf-parser'
// Parsers are imported dynamically to avoid circular dependencies and load faster
import { chunkDocument, RawPageText } from '../parsers/chunker'
import { generateEmbeddingsBatch } from './embedding'
import { chunkRepo, ChunkRecord } from '../db/chunk-repo'
import { getFileById, updateFilePageCount, updateFileChunkCount } from '../db/file-repo'

/**
 * Hàm thực thi quá trình đánh chỉ mục (Index) cho 1 tài liệu cụ thể
 * @param fileId ID của file trong bảng indexed_files
 */
export async function indexFile(fileId: string): Promise<void> {
  const file = getFileById(fileId)
  if (!file) throw new Error(`File with id ${fileId} not found`)

  console.log(`[Indexer] Indexing file: ${file.filename} (${file.file_type})`)

  let pages: RawPageText[] = []
  
  // BƯỚC 1: PARSING THEO TỪNG ĐỊNH DẠNG FILE
  try {
    if (file.file_type === 'pdf') {
      const pdfResult = await parsePdfDocument(file.file_path)
      pages = pdfResult.pages
      updateFilePageCount(fileId, pdfResult.totalPages)
    } else if (file.file_type === 'pptx') {
      const { parsePptxSlides } = await import('../parsers/pptx-parser')
      const pptxResult = await parsePptxSlides(file.file_path)
      pages = pptxResult.slides.map(s => ({
        pageNum: s.slideNumber,
        text: s.rawText
      }))
      updateFilePageCount(fileId, pptxResult.totalSlides)
    } else if (file.file_type === 'docx') {
      const { extractDocxRawText } = await import('../parsers/word-parser')
      const docxText = await extractDocxRawText(file.file_path)
      pages = [{
        pageNum: 1,
        text: docxText
      }]
      updateFilePageCount(fileId, 1)
    } else {
      throw new Error(`Unsupported file type: ${file.file_type}`)
    }
  } catch (error) {
    console.error(`[Indexer] Error parsing file ${file.filename}:`, error)
    throw error
  }

  if (pages.length === 0) {
    console.warn(`[Indexer] No text extracted from ${file.filename}`)
    return
  }

  // Delete previous chunks if any
  chunkRepo.deleteByFileId(fileId)

  const chunks = chunkDocument(pages)
  console.log(`[Indexer] Generated ${chunks.length} chunks for ${file.filename}`)

  // Batch process embeddings to avoid rate limits and improve speed
  const batchSize = 100 // Adjust based on Gemini API limits
  const now = Date.now()

  for (let i = 0; i < chunks.length; i += batchSize) {
    const batch = chunks.slice(i, i + batchSize)
    const texts = batch.map(c => c.content)
    
    try {
      const embeddings = await generateEmbeddingsBatch(texts)
      
      for (let j = 0; j < batch.length; j++) {
        const chunk = batch[j]
        const embedding = embeddings[j]
        
        const record: ChunkRecord = {
          id: chunk.id,
          file_id: fileId,
          workspace_id: file.workspace_id,
          content: chunk.content,
          page_num: chunk.pageNum,
          bbox_json: chunk.bboxJson,
          created_at: now
        }
        
        chunkRepo.insertChunk(record, embedding)
      }
    } catch (error) {
      console.error(`[Indexer] Error generating embeddings for batch ${i}-${i + batchSize}:`, error)
      throw error
    }
  }

  updateFileChunkCount(fileId, chunks.length)
  console.log(`[Indexer] Successfully indexed ${file.filename}`)
}
