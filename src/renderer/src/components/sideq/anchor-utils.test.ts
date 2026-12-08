import { describe, it, expect } from 'vitest'
import {
  normalizeClientRects,
  formatQuotedMessage,
  formatAnchorOriginLabel,
  findNormalizedSubstringRange,
  findSpaceInsensitiveRange
} from './anchor-utils'

describe('anchor-utils', () => {
  it('normalizes and merges same-line client rects into 0..1 page coordinates', () => {
    const pageRect = { left: 100, top: 200, right: 500, bottom: 700, width: 400, height: 500 }
    const rects = normalizeClientRects(
      [
        { left: 140, top: 250, right: 200, bottom: 270, width: 60, height: 20 },
        { left: 202, top: 250, right: 300, bottom: 270, width: 98, height: 20 },
        { left: 140, top: 290, right: 220, bottom: 310, width: 80, height: 20 },
        { left: 140, top: 290, right: 140, bottom: 290, width: 0, height: 0 }
      ],
      pageRect
    )

    expect(rects).toHaveLength(2)
    expect(rects[0].x).toBeCloseTo(0.1, 3)
    expect(rects[0].w).toBeCloseTo(0.4, 3)
    expect(rects[1].y).toBeCloseTo(0.18, 3)
  })

  it('formats chat and pdf-text quotes cleanly above the user question', () => {
    const pdfPrompt = formatQuotedMessage(
      {
        kind: 'pdf-text',
        fileId: 'f1',
        fileName: '07_Gauss.pdf',
        page: 11,
        text: 'chọn phần tử trụ   a_pq khác 0'
      },
      'Giải thích giúp tôi'
    )
    expect(pdfPrompt).toContain('> **[Trích từ 07_Gauss.pdf · Trang 11]:**')
    expect(pdfPrompt).toContain('> chọn phần tử trụ a_pq khác 0')
    expect(pdfPrompt.endsWith('Giải thích giúp tôi')).toBe(true)

    const chatPrompt = formatQuotedMessage(
      { kind: 'chat', messageId: 'm1', text: 'partial pivoting' },
      'Cho ví dụ'
    )
    expect(chatPrompt).toContain('> **[Trích từ tin nhắn trước]:**')
    expect(chatPrompt.endsWith('Cho ví dụ')).toBe(true)
  })

  it('formats anchor origin labels for all 4 anchor types', () => {
    expect(
      formatAnchorOriginLabel({ kind: 'standalone', fileId: 'f1', fileName: 'GTS.pdf', page: 3 })
    ).toBe('Độc lập · GTS.pdf (Tr.3)')
    expect(formatAnchorOriginLabel({ kind: 'standalone' })).toBe('Side Question độc lập')
    expect(
      formatAnchorOriginLabel({
        kind: 'pdf-image',
        fileId: 'f1',
        fileName: 'GTS.pdf',
        page: 5,
        rect: { x: 0, y: 0, w: 0.2, h: 0.2 }
      })
    ).toBe('Ảnh · GTS.pdf · Trang 5')
  })

  it('finds exact character range with collapsed whitespace and occurrence index', () => {
    const full = 'Bước 1:   chọn\nphần tử trụ. Bước 2: chọn   phần tử trụ khác 0.'
    const first = findNormalizedSubstringRange(full, 'chọn phần tử trụ', 0)
    expect(first).not.toBeNull()
    expect(full.slice(first!.start, first!.end)).toBe('chọn\nphần tử trụ')

    const second = findNormalizedSubstringRange(full, 'chọn phần tử trụ', 1)
    expect(second).not.toBeNull()
    expect(full.slice(second!.start, second!.end)).toBe('chọn   phần tử trụ')

    expect(findNormalizedSubstringRange(full, 'không tồn tại', 0)).toBeNull()
  })

  it('matches quotes whose inline KaTeX spacing differs from visible DOM text', () => {
    const domText = '3. Tóm tắt & Điểm dễ nhầm khi học/thi Ảnh hưởng của θ2 khi gấp khúc (θ2 = π/2)'
    const spaceInsensitive = findSpaceInsensitiveRange(domText, 'gấp khúc ( θ 2 = π / 2 )', 0)
    expect(spaceInsensitive).not.toBeNull()
    expect(domText.slice(spaceInsensitive!.start, spaceInsensitive!.end)).toBe('gấp khúc (θ2 = π/2)')

    const multiBlock = findNormalizedSubstringRange(domText, 'học/thi Ảnh hưởng của', 0)
    expect(multiBlock).not.toBeNull()
    expect(domText.slice(multiBlock!.start, multiBlock!.end)).toBe('học/thi Ảnh hưởng của')
  })
})
