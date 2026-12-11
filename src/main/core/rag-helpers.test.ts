import { describe, it, expect } from 'vitest'
import type { ChunkRow } from '../db/chunk-repo'
import {
  parseQuotedInput,
  mergeWithActiveFileBoost,
  orderWithSiblings,
  summarizeForCondense
} from './rag-helpers'

function makeChunk(id: number, fileId: string, chunkIndex: number): ChunkRow {
  return {
    id,
    fileId,
    relPath: `${fileId}.pdf`,
    fileName: `${fileId}.pdf`,
    chunkIndex,
    content: `Nội dung chunk ${id}`,
    heading: '',
    pageStart: 1,
    pageEnd: 1,
    label: 'Trang 1',
    locator: { kind: 'pdf', pages: [] }
  }
}

describe('rag-helpers', () => {
  it('separates PDF and Chat quote boilerplate from search query', () => {
    const pdf = parseQuotedInput(
      '> **[Trích từ 07_Gauss_Jordan.pdf · Trang 11]:**\n> chọn phần tử trụ a_pq khác 0\n\nTại sao phải khác 0?'
    )
    expect(pdf.quotedFileName).toBe('07_Gauss_Jordan.pdf')
    expect(pdf.quotedPage).toBe(11)
    expect(pdf.userQuestion).toBe('Tại sao phải khác 0?')
    expect(pdf.searchQuery).not.toContain('Trích từ')
    expect(pdf.searchQuery).toContain('Tại sao phải khác 0?')
    expect(pdf.searchQuery).toContain('chọn phần tử trụ a_pq khác 0')

    const chat = parseQuotedInput(
      '> **[Trích từ tin nhắn trước]:**\n> partial pivoting giúp giảm sai số\n\nCho ví dụ cụ thể?'
    )
    expect(chat.quotedFileName).toBeNull()
    expect(chat.userQuestion).toBe('Cho ví dụ cụ thể?')
    expect(chat.searchQuery).not.toContain('tin nhắn trước')

    const plain = parseQuotedInput('Giải thích phương pháp Cholesky')
    expect(plain.quotedText).toBeNull()
    expect(plain.searchQuery).toBe('Giải thích phương pháp Cholesky')
  })

  it('boosts active-file chunks while keeping top global non-active hit', () => {
    const global = [makeChunk(1, 'other', 0), makeChunk(2, 'other', 1), makeChunk(3, 'active', 2)]
    const active = [makeChunk(3, 'active', 2), makeChunk(4, 'active', 3), makeChunk(5, 'active', 4)]

    const merged = mergeWithActiveFileBoost(global, active, 4)
    expect(merged.map((c) => c.id)).toEqual([1, 3, 4, 2])
  })

  it('orders sibling chunks contiguously before and after parent seeds', () => {
    const c1 = makeChunk(10, 'f1', 5)
    const c0 = makeChunk(9, 'f1', 4)
    const c2 = makeChunk(11, 'f1', 6)
    const other = makeChunk(20, 'f2', 1)

    const siblingMap = new Map<number, ChunkRow[]>([[10, [c0, c2]]])
    const ordered = orderWithSiblings([c1, other], siblingMap, 5)
    expect(ordered.map((c) => c.id)).toEqual([9, 10, 11, 20])
  })

  it('preserves numbered section headings in long assistant answers for condense', () => {
    const longAnswer = [
      '1. **Trực giác cốt lõi**: ' + 'A'.repeat(420),
      '2. **Công thức chính**: ' + 'B'.repeat(420),
      '3. **Tóm tắt & Điểm dễ nhầm khi thi**: Nắm chắc điều kiện a_pq khác 0.',
      '4. **Ví dụ minh họa**: ' + 'C'.repeat(300)
    ].join('\n\n')

    const summary = summarizeForCondense(longAnswer, 700)
    expect(summary.length).toBeLessThanOrEqual(700)
    expect(summary).toContain('3. **Tóm tắt & Điểm dễ nhầm khi thi**')
  })
})
