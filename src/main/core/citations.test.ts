import { describe, it, expect } from 'vitest'
import { normalizeCitations } from './citations'

describe('normalizeCitations', () => {
  it('splits comma/semicolon separated citations into individual brackets', () => {
    const text = 'Nội dung này dựa vào [C1, C2] và [C3; C4].'
    const valid = new Set(['C1', 'C2', 'C3', 'C4'])
    const res = normalizeCitations(text, valid)

    expect(res.text).toBe('Nội dung này dựa vào [C1][C2] và [C3][C4].')
    expect(res.cited).toEqual(['C1', 'C2', 'C3', 'C4'])
  })

  it('strips invalid or hallucinated citation tags', () => {
    const text = 'Thông tin này từ [C1] và [C99] nhưng [C99] không có thật.'
    const valid = new Set(['C1', 'C2'])
    const res = normalizeCitations(text, valid)

    expect(res.text).toBe('Thông tin này từ [C1] và  nhưng  không có thật.')
    expect(res.cited).toEqual(['C1'])
  })

  it('collects unique citations in order of appearance', () => {
    const text = 'Đầu tiên là [C2], tiếp theo là [C1], rồi lại [C2].'
    const valid = new Set(['C1', 'C2', 'C3'])
    const res = normalizeCitations(text, valid)

    expect(res.cited).toEqual(['C2', 'C1'])
  })
})
