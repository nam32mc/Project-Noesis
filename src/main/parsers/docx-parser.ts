import mammoth from 'mammoth'
import { parse, type HTMLElement } from 'node-html-parser'
import type { ParsedBlock, ParseResult } from './types'
import { normalizeText } from '../core/tokenize'

const BLOCK_TAGS = 'p,h1,h2,h3,h4,h5,h6,li,table'

function inside(el: HTMLElement, tags: string[]): boolean {
  let p = el.parentNode as HTMLElement | null
  while (p && p.tagName) {
    if (tags.includes(p.tagName.toLowerCase())) return true
    p = p.parentNode as HTMLElement | null
  }
  return false
}

export async function parseDocx(absPath: string): Promise<ParseResult & { html: string }> {
  const { value } = await mammoth.convertToHtml({ path: absPath })
  const root = parse(`<div id="root">${value}</div>`)
  const box = root.querySelector('#root')!
  const blocks: ParsedBlock[] = []
  let idx = 0

  for (const el of box.querySelectorAll(BLOCK_TAGS)) {
    if (inside(el, ['li', 'table'])) continue // p nằm trong li/td: đã tính ở phần tử cha

    el.setAttribute('data-block', String(idx))
    const tag = el.tagName.toLowerCase()
    const text = normalizeText(
      tag === 'table'
        ? el
            .querySelectorAll('tr')
            .map((tr) =>
              tr
                .querySelectorAll('td,th')
                .map((c) => c.text.trim())
                .join(' | ')
            )
            .join('\n')
        : el.text
    )

    if (text.length >= 2) {
      blocks.push({
        text,
        page: 0,
        blockIdx: idx,
        isHeading: /^h[1-6]$/.test(tag),
        rects: []
      })
    }
    idx++
  }

  return {
    kind: 'docx',
    blocks,
    pageCount: null,
    emptyPages: [],
    html: box.innerHTML
  }
}

export async function getDocxHtml(absPath: string): Promise<{ html: string }> {
  const res = await parseDocx(absPath)
  return { html: res.html }
}
