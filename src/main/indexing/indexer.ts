import { createHash } from 'crypto'
import { createReadStream } from 'fs'
import { resolve } from 'path'
import type { IndexProgress } from '@shared/types'
import { getDb } from '../db/connection'
import { getWorkspaceById, updateLastIndexedAt } from '../db/workspace-repo'
import {
  listFilesByWorkspace,
  getFileContentHash,
  updateFileStatus,
  updateFileIndexed
} from '../db/file-repo'
import { deleteChunksOfFile, insertChunks } from '../db/chunk-repo'
import { vecInsertMany } from '../retrieval/vector-store'
import { parseFile } from '../parsers'
import { chunkBlocks } from '../core/chunker'
import { embedTexts } from '../ai/embedding'
import { getAi, getProvider, getOpenRouterKey } from '../ai/client'
import { AppException, toAppError } from '../ai/errors'
import { logger } from '../logger'

async function computeFileSha256(filePath: string): Promise<string> {
  return new Promise((res, rej) => {
    const hash = createHash('sha256')
    const stream = createReadStream(filePath)
    stream.on('data', (chunk) => hash.update(chunk))
    stream.on('end', () => res(hash.digest('hex')))
    stream.on('error', (err) => rej(err))
  })
}

export async function indexWorkspace(
  workspaceId: string,
  opts: { force: boolean },
  emit: (p: IndexProgress) => void,
  signal: AbortSignal
): Promise<void> {
  const ws = getWorkspaceById(workspaceId)
  if (!ws) {
    throw new AppException('NOT_FOUND', `Workspace không tồn tại: ${workspaceId}`)
  }

  // 1. Kiểm tra API key sớm nếu dùng Gemini hoặc OpenRouter
  if (getProvider() === 'gemini') {
    try {
      getAi()
    } catch (e) {
      const err = toAppError(e, getProvider())
      emit({
        workspaceId,
        phase: 'error',
        fileName: null,
        filesDone: 0,
        filesTotal: 0,
        chunksDone: 0,
        chunksTotal: 0,
        message: err.message
      })
      throw e
    }
  } else if (getProvider() === 'openrouter') {
    try {
      getOpenRouterKey()
    } catch (e) {
      const err = toAppError(e, getProvider())
      emit({
        workspaceId,
        phase: 'error',
        fileName: null,
        filesDone: 0,
        filesTotal: 0,
        chunksDone: 0,
        chunksTotal: 0,
        message: err.message
      })
      throw e
    }
  }

  const allFiles = listFilesByWorkspace(workspaceId)
  emit({
    workspaceId,
    phase: 'scan',
    fileName: null,
    filesDone: 0,
    filesTotal: allFiles.length,
    chunksDone: 0,
    chunksTotal: 0,
    message: 'Đang kiểm tra các tệp thay đổi...'
  })

  // 2. Lọc danh sách file cần index
  const todo: { file: (typeof allFiles)[0]; absPath: string; hash: string }[] = []
  for (const file of allFiles) {
    if (signal.aborted) {
      emit({
        workspaceId,
        phase: 'cancelled',
        fileName: null,
        filesDone: 0,
        filesTotal: allFiles.length,
        chunksDone: 0,
        chunksTotal: 0,
        message: 'Đã hủy lập chỉ mục'
      })
      return
    }

    const absPath = resolve(ws.rootPath, file.relPath)
    try {
      const hash = await computeFileSha256(absPath)
      const existingHash = getFileContentHash(file.id)

      if (opts.force || file.status !== 'indexed' || hash !== existingHash) {
        todo.push({ file, absPath, hash })
      }
    } catch (err) {
      logger.error(`Không thể đọc file để tính hash: ${file.name}`, err)
      updateFileStatus(file.id, 'error', 'Không thể đọc tệp trên đĩa')
    }
  }

  if (todo.length === 0) {
    updateLastIndexedAt(workspaceId, Date.now())
    emit({
      workspaceId,
      phase: 'done',
      fileName: null,
      filesDone: allFiles.length,
      filesTotal: allFiles.length,
      chunksDone: 0,
      chunksTotal: 0,
      message: 'Tất cả tài liệu đã được cập nhật chỉ mục mới nhất.'
    })
    return
  }

  // 3. Tiến hành index từng file tuần tự
  let filesDone = 0
  let totalChunksDone = 0

  for (const item of todo) {
    const { file, absPath, hash } = item

    if (signal.aborted) {
      emit({
        workspaceId,
        phase: 'cancelled',
        fileName: file.name,
        filesDone,
        filesTotal: todo.length,
        chunksDone: totalChunksDone,
        chunksTotal: totalChunksDone,
        message: 'Đã hủy lập chỉ mục'
      })
      return
    }

    try {
      updateFileStatus(file.id, 'indexing')
      emit({
        workspaceId,
        phase: 'parse',
        fileName: file.name,
        filesDone,
        filesTotal: todo.length,
        chunksDone: totalChunksDone,
        chunksTotal: totalChunksDone,
        message: `Đang phân tích nội dung ${file.name}...`
      })

      const parseResult = await parseFile(absPath, file.ext)

      // Kiểm tra PDF scan / thiếu text
      if (
        file.ext === 'pdf' &&
        parseResult.pageCount &&
        parseResult.emptyPages.length === parseResult.pageCount
      ) {
        updateFileStatus(file.id, 'needs_ocr', 'PDF không có lớp chữ (có thể là tài liệu scan)')
        filesDone++
        continue
      }

      let warningMsg: string | null = null
      if (parseResult.emptyPages.length > 0) {
        warningMsg = `Trang không có chữ: ${parseResult.emptyPages.join(', ')}`
      }

      const drafts = chunkBlocks(parseResult.kind, parseResult.blocks)
      if (drafts.length === 0) {
        updateFileStatus(file.id, 'error', 'Không trích xuất được khối nội dung nào')
        filesDone++
        continue
      }

      emit({
        workspaceId,
        phase: 'embed',
        fileName: file.name,
        filesDone,
        filesTotal: todo.length,
        chunksDone: totalChunksDone,
        chunksTotal: totalChunksDone + drafts.length,
        message: `Đang tạo vector embedding cho ${file.name}...`
      })

      const texts = drafts.map((d) => (d.heading ? `${d.heading}\n${d.content}` : d.content))
      const vectors = await embedTexts(texts, 'RETRIEVAL_DOCUMENT', signal)

      totalChunksDone += drafts.length

      emit({
        workspaceId,
        phase: 'save',
        fileName: file.name,
        filesDone,
        filesTotal: todo.length,
        chunksDone: totalChunksDone,
        chunksTotal: totalChunksDone,
        message: `Đang lưu chỉ mục và vector ${file.name}...`
      })

      const db = getDb()
      db.transaction(() => {
        deleteChunksOfFile(db, file.id)
        const chunkIds = insertChunks(db, file.id, drafts)
        vecInsertMany(
          db,
          chunkIds.map((id, idx) => ({ chunkId: id, vec: vectors[idx] }))
        )
        updateFileIndexed(file.id, {
          status: 'indexed',
          contentHash: hash,
          pageCount: parseResult.pageCount,
          errorMsg: warningMsg
        })
      })()

      filesDone++
    } catch (err) {
      const appErr = toAppError(err, getProvider())
      logger.error(`Lỗi khi index tệp ${file.name}: ${appErr.message}`, err)
      updateFileStatus(file.id, 'error', appErr.message)

      // Dừng vòng lặp nếu lỗi nghiêm trọng do API key hoặc Rate limit
      if (appErr.code === 'NO_API_KEY' || appErr.code === 'API_RATE_LIMIT') {
        emit({
          workspaceId,
          phase: 'error',
          fileName: file.name,
          filesDone,
          filesTotal: todo.length,
          chunksDone: totalChunksDone,
          chunksTotal: totalChunksDone,
          message: appErr.message
        })
        throw err
      }
    }
  }

  updateLastIndexedAt(workspaceId, Date.now())
  emit({
    workspaceId,
    phase: 'done',
    fileName: null,
    filesDone: todo.length,
    filesTotal: todo.length,
    chunksDone: totalChunksDone,
    chunksTotal: totalChunksDone,
    message: 'Hoàn tất lập chỉ mục toàn bộ tài liệu.'
  })
}
