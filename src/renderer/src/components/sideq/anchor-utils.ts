import type { PendingQuote, Rect, SideQuestionAnchor } from '@shared/types'

export interface ViewportRectBox {
  left: number
  top: number
  right: number
  bottom: number
  width: number
  height: number
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

/**
 * Quy đổi danh sách DOMRect từ Text Selection sang mảng Rect chuẩn hóa 0..1
 * theo khung trang PDF, tự động bỏ các box rỗng và gộp các box cùng dòng.
 */
export function normalizeClientRects(
  clientRects: readonly ViewportRectBox[],
  pageRect: ViewportRectBox
): Rect[] {
  if (pageRect.width <= 0 || pageRect.height <= 0) return []

  const raw: Rect[] = []
  for (const r of clientRects) {
    if (r.width < 2 || r.height < 2) continue
    const x1 = clamp01((r.left - pageRect.left) / pageRect.width)
    const y1 = clamp01((r.top - pageRect.top) / pageRect.height)
    const x2 = clamp01((r.right - pageRect.left) / pageRect.width)
    const y2 = clamp01((r.bottom - pageRect.top) / pageRect.height)
    const w = x2 - x1
    const h = y2 - y1
    if (w > 0.002 && h > 0.002) {
      raw.push({ x: x1, y: y1, w, h })
    }
  }

  if (raw.length <= 1) return raw

  // Gộp các rect nằm trên cùng một dòng (chênh lệch y và h nhỏ)
  raw.sort((a, b) => a.y - b.y || a.x - b.x)
  const merged: Rect[] = [raw[0]]
  for (let i = 1; i < raw.length; i++) {
    const prev = merged[merged.length - 1]
    const cur = raw[i]
    const sameLine =
      Math.abs(cur.y - prev.y) < Math.max(prev.h, cur.h) * 0.55 && cur.x <= prev.x + prev.w + 0.02
    if (sameLine) {
      const minX = Math.min(prev.x, cur.x)
      const minY = Math.min(prev.y, cur.y)
      const maxX = Math.max(prev.x + prev.w, cur.x + cur.w)
      const maxY = Math.max(prev.y + prev.h, cur.y + cur.h)
      merged[merged.length - 1] = { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
    } else {
      merged.push(cur)
    }
  }

  return merged
}

export function formatQuotedMessage(
  quote: Extract<PendingQuote, { kind: 'chat' | 'pdf-text' }>,
  userText: string
): string {
  const cleanQuote = quote.text.replace(/\s+/g, ' ').trim()
  const header =
    quote.kind === 'pdf-text'
      ? `> **[Trích từ ${quote.fileName} · Trang ${quote.page}]:**\n> ${cleanQuote}`
      : `> **[Trích từ tin nhắn trước]:**\n> ${cleanQuote}`
  const body = userText.trim()
  return body ? `${header}\n\n${body}` : header
}

export interface PixelRect {
  left: number
  top: number
  width: number
  height: number
}

/**
 * Tìm vị trí chuỗi con theo kiểu bỏ qua khác biệt khoảng trắng (\s+ -> 1 dấu cách)
 * và không phân biệt hoa thường, trả về offset chính xác [start, end) trên `fullText`.
 */
export function findNormalizedSubstringRange(
  fullText: string,
  query: string,
  occurrence = 0
): { start: number; end: number } | null {
  const normQuery = query.replace(/\s+/g, ' ').trim().toLowerCase()
  if (!normQuery || !fullText) return null

  const normChars: string[] = []
  const indexMap: number[] = []
  let inSpace = true // bỏ khoảng trắng đầu chuỗi

  for (let i = 0; i < fullText.length; i++) {
    const ch = fullText[i]
    if (/\s/.test(ch)) {
      if (!inSpace) {
        normChars.push(' ')
        indexMap.push(i)
        inSpace = true
      }
    } else {
      normChars.push(ch.toLowerCase())
      indexMap.push(i)
      inSpace = false
    }
  }

  const normText = normChars.join('')
  let from = 0
  let count = 0
  while (from <= normText.length - normQuery.length) {
    const idx = normText.indexOf(normQuery, from)
    if (idx === -1) return null
    if (count === occurrence) {
      const start = indexMap[idx]
      const end = indexMap[idx + normQuery.length - 1] + 1
      return { start, end }
    }
    count++
    from = idx + normQuery.length
  }

  return null
}

const BLOCK_SELECTOR = 'p, div, li, h1, h2, h3, h4, h5, h6, blockquote, pre, tr, td, th'

function getBlockOwner(node: Node, root: HTMLElement): Element | null {
  const el = node.parentElement
  if (!el) return null
  const block = el.closest(BLOCK_SELECTOR)
  return block && root.contains(block) ? block : root
}

/**
 * Lấy text sạch từ vùng Range trên DOM Chat (loại bỏ node trùng lặp `.katex-mathml`
 * của KaTeX và tự chèn dấu cách giữa các block để khớp 1:1 khi định vị lại).
 */
export function getCleanSelectionText(range: Range): string {
  const frag = range.cloneContents()
  frag
    .querySelectorAll('.katex-mathml, [data-sideq-overlay], [data-sideq-ignore]')
    .forEach((el) => el.remove())

  const holder = document.createElement('div')
  holder.appendChild(frag)

  const walker = document.createTreeWalker(holder, NodeFilter.SHOW_TEXT)
  let out = ''
  let lastBlock: Element | null = null
  let cur = walker.nextNode()
  while (cur) {
    const txt = cur.textContent ?? ''
    if (txt) {
      const blk = getBlockOwner(cur, holder)
      if (lastBlock && blk && lastBlock !== blk && out && !/\s$/.test(out) && !/^\s/.test(txt)) {
        out += ' '
      }
      out += txt
      lastBlock = blk
    }
    cur = walker.nextNode()
  }

  return out.replace(/\s+/g, ' ').trim()
}

function collectScannableTextNodes(container: HTMLElement): Text[] {
  const nodes: Text[] = []
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement
      if (!parent) return NodeFilter.FILTER_REJECT
      if (parent.closest('[data-sideq-overlay], [data-sideq-ignore]')) {
        return NodeFilter.FILTER_REJECT
      }
      // Bỏ phần ẩn dành cho trình đọc màn hình của KaTeX (katex-mathml) để tránh trùng chữ
      if (parent.closest('.katex-mathml')) {
        return NodeFilter.FILTER_REJECT
      }
      return NodeFilter.FILTER_ACCEPT
    }
  })

  let cur = walker.nextNode()
  while (cur) {
    if (cur.nodeType === Node.TEXT_NODE) {
      nodes.push(cur as Text)
    }
    cur = walker.nextNode()
  }
  return nodes
}

export function countOccurrencesBeforeRange(
  container: HTMLElement,
  range: Range,
  quoteText: string
): number {
  const normQuery = quoteText.replace(/\s+/g, ' ').trim().toLowerCase()
  if (!normQuery) return 0

  const nodes = collectScannableTextNodes(container)
  let prefixText = ''
  let lastBlock: Element | null = null
  for (const tn of nodes) {
    const len = tn.textContent?.length ?? 0
    if (len === 0) continue
    const blk = getBlockOwner(tn, container)
    if (tn === range.startContainer) {
      const slice = (tn.textContent ?? '').slice(0, range.startOffset)
      if (lastBlock && blk && lastBlock !== blk && prefixText && !/\s$/.test(prefixText) && slice && !/^\s/.test(slice)) {
        prefixText += ' '
      }
      prefixText += slice
      break
    }
    try {
      const cmp = range.comparePoint(tn, 0)
      if (cmp < 0) {
        const txt = tn.textContent ?? ''
        if (lastBlock && blk && lastBlock !== blk && prefixText && !/\s$/.test(prefixText) && !/^\s/.test(txt)) {
          prefixText += ' '
        }
        prefixText += txt
        lastBlock = blk
      } else {
        break
      }
    } catch {
      break
    }
  }

  const normPrefix = prefixText.replace(/\s+/g, ' ').trim().toLowerCase()
  let count = 0
  let from = 0
  while (from <= normPrefix.length - normQuery.length) {
    const idx = normPrefix.indexOf(normQuery, from)
    if (idx === -1) break
    count++
    from = idx + normQuery.length
  }
  return count
}

export function findSpaceInsensitiveRange(
  fullText: string,
  query: string,
  occurrence = 0
): { start: number; end: number } | null {
  const compactQuery = query.replace(/\s+/g, '').toLowerCase()
  if (!compactQuery || !fullText) return null

  const chars: string[] = []
  const indexMap: number[] = []
  for (let i = 0; i < fullText.length; i++) {
    if (!/\s/.test(fullText[i])) {
      chars.push(fullText[i].toLowerCase())
      indexMap.push(i)
    }
  }

  const compactText = chars.join('')
  let from = 0
  let count = 0
  while (from <= compactText.length - compactQuery.length) {
    const idx = compactText.indexOf(compactQuery, from)
    if (idx === -1) return null
    if (count === occurrence) {
      return {
        start: indexMap[idx],
        end: indexMap[idx + compactQuery.length - 1] + 1
      }
    }
    count++
    from = idx + compactQuery.length
  }
  return null
}

function locateQuoteInText(
  fullText: string,
  quoteText: string,
  occurrence = 0
): { start: number; end: number } | null {
  const exact =
    findNormalizedSubstringRange(fullText, quoteText, occurrence) ??
    findNormalizedSubstringRange(fullText, quoteText, 0) ??
    findSpaceInsensitiveRange(fullText, quoteText, occurrence) ??
    findSpaceInsensitiveRange(fullText, quoteText, 0)
  if (exact) return exact

  // Fallback bám theo tiền tố cho các quote cũ từng bị dính ký tự KaTeX hoặc công thức dài
  const norm = quoteText.replace(/\s+/g, ' ').trim()
  for (const len of [32, 20, 12]) {
    if (norm.length <= len) continue
    const prefix = norm.slice(0, len).trim()
    if (prefix.length < 6) continue
    const hit =
      findNormalizedSubstringRange(fullText, prefix, occurrence) ??
      findNormalizedSubstringRange(fullText, prefix, 0) ??
      findSpaceInsensitiveRange(fullText, prefix, occurrence) ??
      findSpaceInsensitiveRange(fullText, prefix, 0)
    if (hit) return hit
  }
  return null
}

export function measureChatQuoteRects(
  container: HTMLElement,
  quoteText: string,
  occurrence = 0
): PixelRect[] {
  const nodes = collectScannableTextNodes(container)
  if (nodes.length === 0) return []

  const spans: { node: Text; start: number; end: number }[] = []
  let fullText = ''
  let lastBlock: Element | null = null
  for (const node of nodes) {
    const txt = node.textContent ?? ''
    if (!txt) continue
    const blk = getBlockOwner(node, container)
    if (lastBlock && blk && lastBlock !== blk && fullText && !/\s$/.test(fullText) && !/^\s/.test(txt)) {
      fullText += ' '
    }
    const start = fullText.length
    fullText += txt
    spans.push({ node, start, end: fullText.length })
    lastBlock = blk
  }

  const matched = locateQuoteInText(fullText, quoteText, occurrence)
  if (!matched) return []

  const startSpan = spans.find((s) => matched.start < s.end)
  let endSpan: { node: Text; start: number; end: number } | undefined
  for (let i = spans.length - 1; i >= 0; i--) {
    if (spans[i].start < matched.end) {
      endSpan = spans[i]
      break
    }
  }
  if (!startSpan || !endSpan) return []

  const range = document.createRange()
  try {
    range.setStart(startSpan.node, Math.max(0, matched.start - startSpan.start))
    range.setEnd(endSpan.node, Math.min(endSpan.end - endSpan.start, matched.end - endSpan.start))
  } catch {
    return []
  }

  const baseRect = container.getBoundingClientRect()
  const raw: PixelRect[] = []
  for (const r of Array.from(range.getClientRects())) {
    if (r.width < 2 || r.height < 2) continue
    raw.push({
      left: r.left - baseRect.left,
      top: r.top - baseRect.top,
      width: r.width,
      height: r.height
    })
  }

  if (raw.length <= 1) return raw

  // Gộp các rect cùng dòng để viền highlight và chấm ••• bám gọn vào cuối cụm chữ
  raw.sort((a, b) => a.top - b.top || a.left - b.left)
  const merged: PixelRect[] = [raw[0]]
  for (let i = 1; i < raw.length; i++) {
    const prev = merged[merged.length - 1]
    const cur = raw[i]
    const sameLine =
      Math.abs(cur.top - prev.top) < Math.max(prev.height, cur.height) * 0.55 &&
      cur.left <= prev.left + prev.width + 6
    if (sameLine) {
      const minX = Math.min(prev.left, cur.left)
      const minY = Math.min(prev.top, cur.top)
      const maxX = Math.max(prev.left + prev.width, cur.left + cur.width)
      const maxY = Math.max(prev.top + prev.height, cur.top + cur.height)
      merged[merged.length - 1] = {
        left: minX,
        top: minY,
        width: maxX - minX,
        height: maxY - minY
      }
    } else {
      merged.push(cur)
    }
  }
  return merged
}

export function formatAnchorOriginLabel(anchor: SideQuestionAnchor): string {
  if (anchor.kind === 'pdf-text') {
    return `${anchor.fileName} · Trang ${anchor.page}`
  }
  if (anchor.kind === 'pdf-image') {
    return `Ảnh · ${anchor.fileName} · Trang ${anchor.page}`
  }
  if (anchor.kind === 'chat') {
    return 'Trích từ Chat chính'
  }
  if (anchor.fileName) {
    return `Độc lập · ${anchor.fileName}${anchor.page ? ` (Tr.${anchor.page})` : ''}`
  }
  return 'Side Question độc lập'
}
