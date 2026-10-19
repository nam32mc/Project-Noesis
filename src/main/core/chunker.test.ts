import { describe, it, expect } from 'vitest'
import { chunkBlocks } from './chunker'
import type { ParsedBlock } from '../parsers/types'

describe('chunker', () => {
  it('1. groups 3 short blocks into 1 chunk when under target length', () => {
    const blocks: ParsedBlock[] = [
      { text: 'Đoạn văn ngắn thứ nhất.', page: 1, blockIdx: 0, isHeading: false, rects: [] },
      { text: 'Đoạn văn ngắn thứ hai.', page: 1, blockIdx: 1, isHeading: false, rects: [] },
      { text: 'Đoạn văn ngắn thứ ba.', page: 1, blockIdx: 2, isHeading: false, rects: [] }
    ]

    const chunks = chunkBlocks('pdf', blocks)
    expect(chunks).toHaveLength(1)
    expect(chunks[0].content).toBe(
      'Đoạn văn ngắn thứ nhất.\nĐoạn văn ngắn thứ hai.\nĐoạn văn ngắn thứ ba.'
    )
    expect(chunks[0].label).toBe('Trang 1')
  })

  it('2. splits long text (>5000 chars) into multiple chunks respecting maxChars', () => {
    const sentence = 'Đây là câu văn mẫu có độ dài vừa phải để kiểm tra tách chunk. '
    const longText = sentence.repeat(90) // ~5500 chars

    const blocks: ParsedBlock[] = [
      { text: longText, page: 2, blockIdx: 0, isHeading: false, rects: [] }
    ]

    const chunks = chunkBlocks('pdf', blocks)
    expect(chunks.length).toBeGreaterThan(3)

    for (const chunk of chunks) {
      expect(chunk.content.length).toBeLessThanOrEqual(1500 + 400)
    }
  })

  it('3. splits on new heading when minChars is reached, setting heading of next chunk', () => {
    const blocks: ParsedBlock[] = [
      { text: 'Chương 1: Giới thiệu', page: 1, blockIdx: 0, isHeading: true, rects: [] },
      {
        text: 'Nội dung chương 1 rất dài và chi tiết nhằm vượt qua ngưỡng minChars 200 ký tự. '.repeat(
          4
        ),
        page: 1,
        blockIdx: 1,
        isHeading: false,
        rects: []
      },
      { text: 'Chương 2: Kiến trúc hệ thống', page: 2, blockIdx: 2, isHeading: true, rects: [] },
      {
        text: 'Nội dung chương 2 mô tả chi tiết các module trong hệ thống Noesis.',
        page: 2,
        blockIdx: 3,
        isHeading: false,
        rects: []
      }
    ]

    const chunks = chunkBlocks('docx', blocks)
    expect(chunks.length).toBe(2)
    expect(chunks[0].heading).toBe('Chương 1: Giới thiệu')
    expect(chunks[1].heading).toBe('Chương 2: Kiến trúc hệ thống')
  })

  it('4. handles PPTX slides: long slides stay separate, short slides merge with label Slide 1–2', () => {
    // 2 slide dài (> minChars)
    const longBlocks: ParsedBlock[] = [
      {
        text: 'Slide 1 với nội dung dài vượt quá ngưỡng tối thiểu hai trăm ký tự của hệ thống chunking... '.repeat(
          3
        ),
        page: 1,
        blockIdx: 0,
        isHeading: false,
        rects: []
      },
      {
        text: 'Slide 2 với nội dung riêng biệt cũng vượt qua ngưỡng tối thiểu hai trăm ký tự của hệ thống... '.repeat(
          3
        ),
        page: 2,
        blockIdx: 1,
        isHeading: false,
        rects: []
      }
    ]

    const longChunks = chunkBlocks('pptx', longBlocks)
    expect(longChunks).toHaveLength(2)
    expect(longChunks[0].label).toBe('Slide 1')
    expect(longChunks[1].label).toBe('Slide 2')

    // 2 slide ngắn gom lại
    const shortBlocks: ParsedBlock[] = [
      { text: 'Slide 1 ngắn.', page: 1, blockIdx: 0, isHeading: false, rects: [] },
      { text: 'Slide 2 ngắn.', page: 2, blockIdx: 1, isHeading: false, rects: [] }
    ]

    const mergedChunks = chunkBlocks('pptx', shortBlocks)
    expect(mergedChunks).toHaveLength(1)
    expect(mergedChunks[0].label).toBe('Slide 1–2')
    expect(mergedChunks[0].pageStart).toBe(1)
    expect(mergedChunks[0].pageEnd).toBe(2)
  })

  it('5. collects PDF locator.pages rects grouped per page', () => {
    const blocks: ParsedBlock[] = [
      {
        text: 'Dòng 1 trang 1',
        page: 1,
        blockIdx: 0,
        isHeading: false,
        rects: [{ x: 0.1, y: 0.1, w: 0.8, h: 0.05 }]
      },
      {
        text: 'Dòng 2 trang 1',
        page: 1,
        blockIdx: 1,
        isHeading: false,
        rects: [{ x: 0.1, y: 0.2, w: 0.8, h: 0.05 }]
      },
      {
        text: 'Dòng 1 trang 2',
        page: 2,
        blockIdx: 2,
        isHeading: false,
        rects: [{ x: 0.1, y: 0.15, w: 0.7, h: 0.06 }]
      }
    ]

    const chunks = chunkBlocks('pdf', blocks)
    expect(chunks).toHaveLength(1)
    if (chunks[0].locator.kind === 'pdf') {
      expect(chunks[0].locator.pages).toHaveLength(2)
      expect(chunks[0].locator.pages[0].page).toBe(1)
      expect(chunks[0].locator.pages[0].rects).toHaveLength(2)
      expect(chunks[0].locator.pages[1].page).toBe(2)
      expect(chunks[0].locator.pages[1].rects).toHaveLength(1)
    } else {
      throw new Error('Expected PDF locator')
    }
  })

  it('6. hard splits 3000 chars text without any punctuation into pieces <= maxChars', () => {
    const unbroken = 'A'.repeat(3000)
    const blocks: ParsedBlock[] = [
      { text: unbroken, page: 1, blockIdx: 0, isHeading: false, rects: [] }
    ]

    const chunks = chunkBlocks('docx', blocks)
    expect(chunks.length).toBeGreaterThan(1)
    for (const chunk of chunks) {
      expect(chunk.content.length).toBeLessThanOrEqual(1500 + 400)
    }
  })
})
