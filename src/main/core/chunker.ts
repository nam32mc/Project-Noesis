import type { Locator, Rect } from '@shared/types'
import { CHUNK } from '@shared/constants'
import type { ParsedBlock } from '../parsers/types'

export interface ChunkDraft {
  content: string
  heading: string
  pageStart: number
  pageEnd: number
  label: string
  locator: Locator
}

type Kind = 'pdf' | 'docx' | 'pptx'

interface ChunkOptions {
  targetChars: number
  maxChars: number
  minChars: number
  overlapMaxChars: number
}

function splitLong(b: ParsedBlock, max: number): ParsedBlock[] {
  if (b.text.length <= max) return [b]
  const parts: string[] = []
  let cur = ''

  for (const s of b.text.split(/(?<=[.!?;:])\s+/)) {
    if ((cur + ' ' + s).length > max && cur) {
      parts.push(cur)
      cur = s
    } else {
      cur = cur ? `${cur} ${s}` : s
    }
  }
  if (cur) parts.push(cur)

  const hard = parts.flatMap((p) =>
    p.length <= max ? [p] : (p.match(new RegExp(`.{1,${max}}`, 'gs')) ?? [p])
  )
  return hard.map((text) => ({ ...b, text }))
}

function makeLocator(kind: Kind, blocks: ParsedBlock[]): Locator {
  if (kind === 'docx') {
    return {
      kind: 'docx',
      blockIdxs: [...new Set(blocks.map((b) => b.blockIdx))]
    }
  }
  if (kind === 'pptx') {
    return {
      kind: 'pptx',
      slide: blocks[0].page
    }
  }

  const byPage = new Map<number, Rect[]>()
  for (const b of blocks) {
    byPage.set(b.page, [...(byPage.get(b.page) ?? []), ...b.rects])
  }

  return {
    kind: 'pdf',
    pages: [...byPage].map(([page, rects]) => ({
      page,
      rects: rects.slice(0, 80)
    }))
  }
}

function makeLabel(kind: Kind, s: number, e: number, heading: string): string {
  if (kind === 'docx') return heading || 'Văn bản'
  const unit = kind === 'pdf' ? 'Trang' : 'Slide'
  return s === e ? `${unit} ${s}` : `${unit} ${s}–${e}`
}

export function chunkBlocks(
  kind: Kind,
  blocks: ParsedBlock[],
  opt: ChunkOptions = CHUNK
): ChunkDraft[] {
  const out: ChunkDraft[] = []
  let cur: ParsedBlock[] = []
  let curLen = 0
  let heading = ''
  let chunkHeading = ''

  const flush = (carryOverlap: boolean): void => {
    if (cur.length === 0) return
    const content = cur.map((b) => b.text).join('\n')
    const pages = cur.map((b) => b.page).filter((p) => p > 0)
    const s = pages.length ? Math.min(...pages) : 0
    const e = pages.length ? Math.max(...pages) : 0

    out.push({
      content,
      heading: chunkHeading,
      pageStart: s,
      pageEnd: e,
      label: makeLabel(kind, s, e, chunkHeading),
      locator: makeLocator(kind, cur)
    })

    const last = cur[cur.length - 1]
    cur = []
    curLen = 0

    if (
      carryOverlap &&
      kind !== 'pptx' &&
      !last.isHeading &&
      last.text.length <= opt.overlapMaxChars
    ) {
      cur = [last]
      curLen = last.text.length
    }
    chunkHeading = heading
  }

  for (const b of blocks) {
    if (b.isHeading) heading = b.text.slice(0, 120)

    const boundary =
      kind === 'pptx' ? cur.length > 0 && b.page !== cur[cur.length - 1].page : b.isHeading

    if (boundary && curLen >= opt.minChars) flush(false)
    if (cur.length === 0) chunkHeading = heading

    for (const piece of splitLong(b, opt.maxChars)) {
      if (curLen + piece.text.length > opt.targetChars && curLen >= opt.minChars) {
        flush(true)
      }
      cur.push(piece)
      curLen += piece.text.length + 1
    }
  }

  flush(false)
  return out
}
