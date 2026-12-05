import { describe, it, expect } from 'vitest'
import { parseMathText, normalizeBareLatex } from './math-text'

describe('math-text parser', () => {
  it('parses explicit $...$, $$...$$, \\(...\\), and \\[...\\] delimiters', () => {
    const segs = parseMathText('Công thức $a_{tq}$ và $$x^2 + 1$$ cùng \\(L_t\\) và \\[A x = b\\].')
    expect(segs.filter((s) => s.type === 'inline').map((s) => s.content)).toEqual([
      'a_{tq}',
      'L_t'
    ])
    expect(segs.filter((s) => s.type === 'display').map((s) => s.content)).toEqual([
      'x^2 + 1',
      'A x = b'
    ])
  })

  it('auto-detects bare math expressions inside Vietnamese prose', () => {
    const segs = parseMathText('Thực hiện phép biến đổi L_t - (a_{tq}/a_{pq})*L_p để khử cột q')
    const inlineMath = segs.filter((s) => s.type === 'inline').map((s) => s.content)
    expect(inlineMath).toEqual(['L_t', 'a_{tq}', 'a_{pq}', 'L_p'])
  })

  it('normalizes 2-character bare subscripts like a_pq and a_tq into braced LaTeX', () => {
    expect(normalizeBareLatex('a_pq')).toBe('a_{pq}')
    const segs = parseMathText('Tính hệ số khử c = a_tq / a_pq')
    expect(segs.filter((s) => s.type === 'inline').map((s) => s.content)).toEqual([
      'a_{tq}',
      'a_{pq}'
    ])
  })

  it('does not corrupt snake_case identifiers or plain Vietnamese text', () => {
    const segs = parseMathText('Chế độ algo_stepper và file_id hoạt động bình thường.')
    expect(segs).toEqual([
      { type: 'text', content: 'Chế độ algo_stepper và file_id hoạt động bình thường.' }
    ])
  })
})
