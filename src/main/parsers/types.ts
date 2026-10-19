import type { Rect } from '@shared/types'

export interface ParsedBlock {
  text: string // đã NFC, gọn khoảng trắng
  page: number // PDF: số trang (1-based) | PPTX: số slide (1-based) | DOCX: 0
  blockIdx: number // DOCX: chỉ số data-block; loại khác: thứ tự block trong file
  isHeading: boolean
  rects: Rect[] // chỉ PDF (chuẩn hoá 0..1); loại khác: []
}

export interface ParseResult {
  kind: 'pdf' | 'docx' | 'pptx'
  blocks: ParsedBlock[]
  pageCount: number | null
  emptyPages: number[] // PDF: trang gần như không có text (nghi scan)
}
