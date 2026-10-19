import { promises as fs } from 'fs'
import { resolve, sep } from 'path'
import { z } from 'zod'
import { handle } from './register'
import { getFileById } from '../db/file-repo'
import { getDocxHtml } from '../parsers/docx-parser'
import { getPptxSlides } from '../parsers/pptx-parser'
import { parseFile } from '../parsers'
import { chunkBlocks } from '../core/chunker'
import { AppException } from '../ai/errors'

function resolveAndValidateFilePath(fileId: string): string {
  const file = getFileById(fileId)
  if (!file) {
    throw new AppException('NOT_FOUND', `Không tìm thấy file với ID ${fileId}`)
  }

  const rootAbs = resolve(file.rootPath)
  const fileAbs = resolve(rootAbs, file.relPath)

  // Bắt buộc: chống Path Traversal đọc ngoài workspace
  if (!fileAbs.startsWith(rootAbs + sep)) {
    throw new AppException('INVALID_INPUT', 'Truy cập file ngoài thư mục workspace bị từ chối.')
  }

  return fileAbs
}

export function registerFilesIpc(): void {
  handle('file:readBinary', z.object({ fileId: z.string().min(1) }), async (req) => {
    const absPath = resolveAndValidateFilePath(req.fileId)
    const buf = await fs.readFile(absPath)
    return new Uint8Array(buf)
  })

  handle('file:getDocxHtml', z.object({ fileId: z.string().min(1) }), async (req) => {
    const absPath = resolveAndValidateFilePath(req.fileId)
    return await getDocxHtml(absPath)
  })

  handle('file:getPptxSlides', z.object({ fileId: z.string().min(1) }), async (req) => {
    const absPath = resolveAndValidateFilePath(req.fileId)
    return await getPptxSlides(absPath)
  })

  handle('debug:parseFile', z.object({ fileId: z.string().min(1) }), async (req) => {
    const file = getFileById(req.fileId)
    if (!file) {
      throw new AppException('NOT_FOUND', `Không tìm thấy file với ID ${req.fileId}`)
    }
    const absPath = resolveAndValidateFilePath(req.fileId)
    const result = await parseFile(absPath, file.ext)
    const chunks = chunkBlocks(result.kind, result.blocks)

    return {
      blocks: result.blocks.length,
      chunks: chunks.length,
      emptyPages: result.emptyPages,
      sample: chunks.slice(0, 5).map((c) => ({
        label: c.label,
        heading: c.heading,
        chars: c.content.length,
        preview: c.content.slice(0, 120)
      }))
    }
  })
}
