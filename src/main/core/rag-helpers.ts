import type { ChunkRow } from '../db/chunk-repo'
import { stripThinking } from './think-filter'

export interface ParsedQuotedInput {
  userQuestion: string
  quotedText: string | null
  quotedFileName: string | null
  quotedPage: number | null
  searchQuery: string
}

const PDF_QUOTE_RE = /^>\s*\*\*\[Trích từ\s+(.+?)\s*·\s*Trang\s+(\d+)\]:\*\*\s*\n>\s*([\s\S]+?)(?:\n\n([\s\S]*))?$/
const CHAT_QUOTE_RE = /^>\s*\*\*\[Trích từ tin nhắn trước\]:\*\*\s*\n>\s*([\s\S]+?)(?:\n\n([\s\S]*))?$/

/**
 * Tách phần khung Quote Markdown (nếu có) khỏi câu hỏi thật của người dùng
 * để tránh làm nhiễu truy vấn BM25/Vector bằng chuỗi "> **[Trích từ ...]**".
 */
export function parseQuotedInput(rawText: string): ParsedQuotedInput {
  const trimmed = rawText.trim()

  const pdfMatch = PDF_QUOTE_RE.exec(trimmed)
  if (pdfMatch) {
    const quotedFileName = pdfMatch[1].trim()
    const quotedPage = Math.max(1, parseInt(pdfMatch[2], 10) || 1)
    const quotedText = pdfMatch[3].replace(/\s+/g, ' ').trim()
    const userQuestion = (pdfMatch[4] ?? '').trim()
    const snippetForSearch = quotedText.slice(0, 160).trim()
    const searchQuery = [userQuestion, snippetForSearch].filter(Boolean).join(' ')
    return {
      userQuestion: userQuestion || quotedText,
      quotedText,
      quotedFileName,
      quotedPage,
      searchQuery: searchQuery || trimmed
    }
  }

  const chatMatch = CHAT_QUOTE_RE.exec(trimmed)
  if (chatMatch) {
    const quotedText = chatMatch[1].replace(/\s+/g, ' ').trim()
    const userQuestion = (chatMatch[2] ?? '').trim()
    const snippetForSearch = quotedText.slice(0, 160).trim()
    const searchQuery = [userQuestion, snippetForSearch].filter(Boolean).join(' ')
    return {
      userQuestion: userQuestion || quotedText,
      quotedText,
      quotedFileName: null,
      quotedPage: null,
      searchQuery: searchQuery || trimmed
    }
  }

  return {
    userQuestion: trimmed,
    quotedText: null,
    quotedFileName: null,
    quotedPage: null,
    searchQuery: trimmed
  }
}

/**
 * Trộn kết quả toàn workspace với probe ưu tiên từ file đang mở (activeFileRows):
 * - Giữ top-1 toàn cục nếu nó không nằm trong activeFileRows (để không đánh mất kết quả cực khớp ở file khác).
 * - Đan xen tối đa `ceil(wantK / 2)` đoạn từ file đang mở để AI nắm chắc tài liệu người học đang đọc.
 * - Lấp đầy phần còn lại từ danh sách toàn cục (không trùng id).
 */
export function mergeWithActiveFileBoost(
  globalRows: ChunkRow[],
  activeFileRows: ChunkRow[],
  wantK: number
): ChunkRow[] {
  if (wantK <= 0) return []
  if (activeFileRows.length === 0) return globalRows.slice(0, wantK)
  if (globalRows.length === 0) return activeFileRows.slice(0, wantK)

  const out: ChunkRow[] = []
  const seen = new Set<number>()
  const push = (r: ChunkRow | undefined): void => {
    if (!r || seen.has(r.id) || out.length >= wantK) return
    seen.add(r.id)
    out.push(r)
  }

  const activeIds = new Set(activeFileRows.map((r) => r.id))
  const topGlobal = globalRows[0]
  if (topGlobal && !activeIds.has(topGlobal.id)) {
    push(topGlobal)
  }

  const activeQuota = Math.ceil(wantK / 2)
  for (let i = 0; i < activeFileRows.length && out.length < activeQuota + (topGlobal && !activeIds.has(topGlobal.id) ? 1 : 0); i++) {
    push(activeFileRows[i])
  }

  for (const r of globalRows) {
    if (out.length >= wantK) break
    push(r)
  }

  for (const r of activeFileRows) {
    if (out.length >= wantK) break
    push(r)
  }

  return out.slice(0, wantK)
}

/**
 * Chèn các sibling chunk (chunk_index - 1 và chunk_index + 1 cùng file)
 * ngay liền kề trước/sau chunk cha để giữ nguyên mạch định lý/chứng minh.
 */
export function orderWithSiblings(
  seedRows: ChunkRow[],
  siblingMap: Map<number, ChunkRow[]>,
  maxTotal: number
): ChunkRow[] {
  if (seedRows.length === 0 || maxTotal <= 0) return []
  const out: ChunkRow[] = []
  const seen = new Set<number>()

  const pushUnique = (r: ChunkRow): void => {
    if (seen.has(r.id) || out.length >= maxTotal) return
    seen.add(r.id)
    out.push(r)
  }

  for (const seed of seedRows) {
    const siblings = siblingMap.get(seed.id) ?? []
    const before = siblings
      .filter((s) => s.fileId === seed.fileId && s.chunkIndex < seed.chunkIndex)
      .sort((a, b) => a.chunkIndex - b.chunkIndex)
    const after = siblings
      .filter((s) => s.fileId === seed.fileId && s.chunkIndex > seed.chunkIndex)
      .sort((a, b) => a.chunkIndex - b.chunkIndex)

    for (const b of before) pushUnique(b)
    pushUnique(seed)
    for (const a of after) pushUnique(a)

    if (out.length >= maxTotal) break
  }

  return out.slice(0, maxTotal)
}

const HEADING_LINE_RE = /^\s*(?:#{1,4}\s|\d+\.\s|\*\*[^*]{2,80}\*\*)/

/**
 * Rút gọn câu trả lời dài cho bộ condenseQuestion:
 * giữ phần mở đầu, tất cả dòng tiêu đề mục (vd "1. ...", "3. ...", "### ..."), và phần kết,
 * giúp câu hỏi nối tiếp ("giải thích lại mục 3") không bị mù ngữ cảnh khi bài giảng > 1000 chữ.
 */
export function summarizeForCondense(text: string, maxChars = 900): string {
  const clean = stripThinking(text).trim()
  if (clean.length <= maxChars) return clean

  const rawHeadBudget = Math.floor(maxChars * 0.38)
  const tailBudget = Math.floor(maxChars * 0.22)
  const middleSlice = clean.slice(rawHeadBudget, Math.max(rawHeadBudget, clean.length - tailBudget))

  const middleHeadings = middleSlice
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => HEADING_LINE_RE.test(l))
    .map((l) => (l.length > 80 ? `${l.slice(0, 80).trimEnd()}…` : l))

  const outlineBudget = Math.floor(maxChars * 0.34)
  const pickedHeadings: string[] = []
  let outlineLen = 0
  for (const h of middleHeadings) {
    if (outlineLen + h.length + 1 > outlineBudget) break
    pickedHeadings.push(h)
    outlineLen += h.length + 1
  }

  const outline =
    pickedHeadings.length > 0 ? `\n[Các mục chính]:\n${pickedHeadings.join('\n')}\n` : '\n...\n'
  const tail = clean.slice(Math.max(rawHeadBudget, clean.length - tailBudget)).trimStart()
  const headBudget = Math.max(80, maxChars - outline.length - tail.length)
  const head = clean.slice(0, headBudget).trimEnd()
  const combined = `${head}${outline}${tail}`
  return combined.length <= maxChars ? combined : combined.slice(0, maxChars)
}
