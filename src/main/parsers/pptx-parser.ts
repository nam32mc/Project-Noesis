import { readFile } from 'node:fs/promises'
import JSZip from 'jszip'
import type { ParsedBlock, ParseResult } from './types'
import { normalizeText } from '../core/tokenize'

export interface PptxSlide {
  index: number
  title: string
  paragraphs: string[]
}

const decode = (s: string): string =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, '&')

function paragraphsOf(xml: string): string[] {
  const out: string[] = []
  for (const p of xml.match(/<a:p[ >][\s\S]*?<\/a:p>/g) ?? []) {
    let t = ''
    for (const m of p.matchAll(/<(?:a|m):t[^>]*>([\s\S]*?)<\/(?:a|m):t>/g)) {
      t += decode(m[1])
    }
    t = normalizeText(t)
    if (t) out.push(t)
  }
  return out
}

export async function parsePptxSlides(absPath: string): Promise<PptxSlide[]> {
  const zip = await JSZip.loadAsync(await readFile(absPath))
  const files = Object.keys(zip.files)
    .map((n) => ({ n, m: /^ppt\/slides\/slide(\d+)\.xml$/.exec(n) }))
    .filter((x): x is { n: string; m: RegExpExecArray } => x.m !== null)
    .map((x) => ({ name: x.n, num: Number(x.m[1]) }))
    .sort((a, b) => a.num - b.num)

  const slides: PptxSlide[] = []
  for (const [i, f] of files.entries()) {
    const xml = await zip.file(f.name)!.async('string')
    let title = ''
    const paragraphs: string[] = []

    for (const shape of xml.match(/<p:(sp|graphicFrame)[ >][\s\S]*?<\/p:\1>/g) ?? []) {
      const ps = paragraphsOf(shape)
      if (ps.length === 0) continue
      if (!title && /<p:ph[^>]*type="(title|ctrTitle)"/.test(shape)) {
        title = ps.join(' ')
      } else {
        paragraphs.push(...ps)
      }
    }

    slides.push({ index: i + 1, title, paragraphs })
  }
  return slides
}

export async function parsePptx(absPath: string): Promise<ParseResult & { slides: PptxSlide[] }> {
  const slides = await parsePptxSlides(absPath)
  const blocks: ParsedBlock[] = []
  let idx = 0
  for (const s of slides) {
    if (s.title) {
      blocks.push({
        text: s.title,
        page: s.index,
        blockIdx: idx++,
        isHeading: true,
        rects: []
      })
    }
    for (const p of s.paragraphs) {
      blocks.push({
        text: p,
        page: s.index,
        blockIdx: idx++,
        isHeading: false,
        rects: []
      })
    }
  }
  return { kind: 'pptx', blocks, pageCount: slides.length, emptyPages: [], slides }
}

export async function getPptxSlides(absPath: string): Promise<{ slides: PptxSlide[] }> {
  const slides = await parsePptxSlides(absPath)
  return { slides }
}
