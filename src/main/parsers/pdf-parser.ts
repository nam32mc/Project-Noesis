import { readFile } from 'node:fs/promises'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.js'
import type { Rect } from '@shared/types'
import type { ParsedBlock, ParseResult } from './types'
import { normalizeText } from '../core/tokenize'

interface RawItem {
  str: string
  x: number
  y: number
  w: number
  h: number
}

interface Line {
  text: string
  rect: Rect
  size: number
}

function buildLines(items: unknown[], W: number, H: number): Line[] {
  const raw: RawItem[] = []
  for (const it of items) {
    if (typeof it !== 'object' || it === null || !('str' in it) || !('transform' in it)) continue
    const t = it as { str: string; transform: number[]; width: number; height: number }
    if (t.str.trim() === '') continue
    raw.push({
      str: t.str,
      x: t.transform[4],
      y: t.transform[5],
      w: t.width,
      h: t.height || Math.abs(t.transform[3])
    })
  }

  raw.sort((a, b) => b.y - a.y || a.x - b.x) // từ trên xuống dưới (y trong PDF hướng lên)

  const groups: RawItem[][] = []
  for (const r of raw) {
    const g = groups[groups.length - 1]
    if (g && Math.abs(g[0].y - r.y) <= Math.max(2, 0.5 * g[0].h)) {
      g.push(r)
    } else {
      groups.push([r])
    }
  }

  return groups.map((g): Line => {
    g.sort((a, b) => a.x - b.x)
    let text = ''
    let prevEnd = -Infinity
    for (const it of g) {
      if (text && it.x - prevEnd > 0.15 * it.h && !text.endsWith(' ') && !it.str.startsWith(' ')) {
        text += ' '
      }
      text += it.str
      prevEnd = it.x + it.w
    }

    const x0 = Math.min(...g.map((i) => i.x))
    const x1 = Math.max(...g.map((i) => i.x + i.w))
    const yb = Math.min(...g.map((i) => i.y))
    const yt = Math.max(...g.map((i) => i.y + i.h))
    // Lật trục y: PDF (0 ở dưới-trái) -> màn hình (0 ở trên-trái)
    const rect: Rect = {
      x: Math.max(0, Math.min(1, x0 / W)),
      y: Math.max(0, Math.min(1, 1 - yt / H)),
      w: Math.max(0, Math.min(1, (x1 - x0) / W)),
      h: Math.max(0, Math.min(1, (yt - yb) / H))
    }
    return { text, rect, size: Math.max(...g.map((i) => i.h)) }
  })
}

export async function parsePdf(absPath: string): Promise<ParseResult> {
  const fileBytes = await readFile(absPath)
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(fileBytes),
    useSystemFonts: true,
    isEvalSupported: false,
    disableFontFace: true,
    verbosity: 0
  }).promise

  const emptyPages: number[] = []
  const pageLines: { page: number; lines: Line[] }[] = []
  const allSizes: number[] = []

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p)
    const vp = page.getViewport({ scale: 1 })
    const tc = await page.getTextContent()
    const lines = buildLines(tc.items, vp.width, vp.height)

    const totalChars = lines.reduce((acc, l) => acc + l.text.trim().length, 0)
    if (totalChars < 20) {
      emptyPages.push(p)
    }

    for (const l of lines) {
      if (l.size > 0) {
        allSizes.push(l.size)
      }
    }

    pageLines.push({ page: p, lines })
    page.cleanup()
  }

  allSizes.sort((a, b) => a - b)
  const median = allSizes.length > 0 ? allSizes[Math.floor(allSizes.length / 2)] : 12

  const isHeadingLine = (line: Line): boolean => {
    return line.size >= 1.25 * median && line.text.length <= 120
  }

  const blocks: ParsedBlock[] = []
  let blockIdx = 0

  for (const { page, lines } of pageLines) {
    if (lines.length === 0) continue

    const paragraphs: Line[][] = []
    let curPara: Line[] = []

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]
      if (curPara.length === 0) {
        curPara.push(line)
        continue
      }

      const prev = curPara[curPara.length - 1]
      const gap = line.rect.y - (prev.rect.y + prev.rect.h)
      const headingDiff = isHeadingLine(line) !== isHeadingLine(prev)

      if (gap > 0.8 * prev.rect.h || headingDiff) {
        paragraphs.push(curPara)
        curPara = [line]
      } else {
        curPara.push(line)
      }
    }

    if (curPara.length > 0) {
      paragraphs.push(curPara)
    }

    for (const para of paragraphs) {
      let combined = ''
      for (let j = 0; j < para.length; j++) {
        const text = para[j].text
        if (j === 0) {
          combined = text
        } else {
          const prevText = para[j - 1].text
          if (prevText.endsWith('-') && /^[a-zà-ỹ]/i.test(text)) {
            combined = combined.slice(0, -1) + text
          } else {
            combined += ' ' + text
          }
        }
      }

      const normalized = normalizeText(combined)
      if (normalized.length >= 2) {
        blocks.push({
          text: normalized,
          page,
          blockIdx: blockIdx++,
          isHeading: para.every((l) => isHeadingLine(l)),
          rects: para.map((l) => l.rect)
        })
      }
    }
  }

  await doc.destroy()

  return {
    kind: 'pdf',
    blocks,
    pageCount: doc.numPages,
    emptyPages
  }
}
