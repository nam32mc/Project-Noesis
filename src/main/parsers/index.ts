import type { ParseResult } from './types'
import { parsePdf } from './pdf-parser'
import { parseDocx } from './docx-parser'
import { parsePptx } from './pptx-parser'
import { AppException } from '../ai/errors'

export * from './types'
export * from './pdf-parser'
export * from './docx-parser'
export * from './pptx-parser'

export async function parseFile(absPath: string, ext: string): Promise<ParseResult> {
  const normalizedExt = ext.toLowerCase().replace(/^\./, '')

  switch (normalizedExt) {
    case 'pdf':
      return await parsePdf(absPath)
    case 'docx':
      return await parseDocx(absPath)
    case 'pptx':
      return await parsePptx(absPath)
    default:
      throw new AppException('INVALID_INPUT', `Định dạng tệp không được hỗ trợ: ${ext}`)
  }
}
