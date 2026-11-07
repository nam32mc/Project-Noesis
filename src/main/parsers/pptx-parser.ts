import { readFile } from 'node:fs/promises'
import JSZip from 'jszip'
import type { ParsedBlock, ParseResult } from './types'
import { normalizeText } from '../core/tokenize'

export interface PptxSlide {
  index: number
  title: string
  paragraphs: string[]
  images?: string[]
}

// Ngưỡng an toàn cho payload ảnh qua IPC (tránh treo UI với deck nặng ảnh)
const MAX_IMAGE_BYTES = 2 * 1024 * 1024
const MAX_TOTAL_IMAGE_BYTES = 12 * 1024 * 1024

const decode = (s: string): string =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_m, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&amp;/g, '&')

function getMimeType(ext: string): string {
  switch (ext.toLowerCase()) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg'
    case 'png':
      return 'image/png'
    case 'gif':
      return 'image/gif'
    case 'svg':
      return 'image/svg+xml'
    case 'webp':
      return 'image/webp'
    default:
      return 'image/png'
  }
}

// Chuẩn hoá Target trong .rels về đường dẫn zip tuyệt đối ("ppt/media/x.png").
// Hỗ trợ: "../media/x.png" (tương đối từ ppt/slides/_rels), "../../media/x.png",
// "/ppt/media/x.png" và "ppt/media/x.png" (tuyệt đối trong gói).
function normalizeMediaTarget(target: string): string | null {
  const parts = target.split(/[\\/]+/).filter((p) => p.length > 0 && p !== '.')
  // Bỏ các đoạn ".." ở đầu (đường dẫn tương đối từ ppt/slides/_rels)
  while (parts.length > 0 && parts[0] === '..') {
    parts.shift()
  }
  const joined = parts.join('/')
  if (joined.startsWith('ppt/media/')) {
    return joined
  }
  if (joined.startsWith('media/')) {
    return 'ppt/' + joined
  }
  return null
}

function paragraphsOf(xml: string): string[] {
  const out: string[] = []
  for (const p of xml.match(/<a:p[ >][\s\S]*?<\/a:p>/g) ?? []) {
    let t = ''
    // Chỉ match thẻ <a:t> hoặc <m:t> (phải có khoảng trắng hoặc dấu > ngay sau t để tránh nhầm thẻ <a:tabLst/>)
    for (const m of p.matchAll(/<(?:a|m):t(?:\s[^>]*)?>([\s\S]*?)<\/(?:a|m):t>/g)) {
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
  let usedImageBytes = 0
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

    // Trích xuất hình ảnh của slide từ file .rels
    const images: string[] = []
    const relName = `ppt/slides/_rels/slide${f.num}.xml.rels`
    const relFile = zip.file(relName)

    if (relFile) {
      try {
        const relXml = await relFile.async('string')
        const relMap = new Map<string, string>()

        for (const m of relXml.matchAll(/<Relationship[^>]+Id="([^"]+)"[^>]+Target="([^"]+)"/g)) {
          relMap.set(m[1], m[2])
        }
        for (const m of relXml.matchAll(/<Relationship[^>]+Target="([^"]+)"[^>]+Id="([^"]+)"/g)) {
          relMap.set(m[2], m[1])
        }

        // Tìm các r:embed hoặc r:link trỏ vào hình ảnh trong slide XML.
        // Giới hạn kích thước để payload IPC không quá lớn gây treo UI với deck nặng.
        for (const m of xml.matchAll(/<a:blip[^>]+(?:r:embed|r:link)="([^"]+)"/g)) {
          if (usedImageBytes >= MAX_TOTAL_IMAGE_BYTES) break
          const rId = m[1]
          const target = relMap.get(rId)
          if (target) {
            // Chuẩn hoá Target về đường dẫn zip: "../media/image1.png" -> "ppt/media/image1.png"
            const cleanedPath = normalizeMediaTarget(target)
            const imgFile = cleanedPath ? zip.file(cleanedPath) : null
            if (imgFile) {
              const bytes = await imgFile.async('uint8array')
              if (bytes.length > 0 && bytes.length <= MAX_IMAGE_BYTES) {
                usedImageBytes += bytes.length
                const ext = target.split('.').pop() || 'png'
                const b64 = Buffer.from(bytes).toString('base64')
                images.push(`data:${getMimeType(ext)};base64,${b64}`)
              }
            }
          }
        }
      } catch {
        // Bỏ qua nếu có lỗi đọc quan hệ ảnh
      }
    }

    slides.push({ index: i + 1, title, paragraphs, images })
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
