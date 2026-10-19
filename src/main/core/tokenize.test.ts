import { describe, it, expect } from 'vitest'
import { normalizeText, tokenizeVi } from './tokenize'

describe('tokenize', () => {
  it('normalizes NFD text to NFC and collapses whitespace', () => {
    // "ma trận" in decomposed NFD form
    const nfd = 'ma trâ\u0323n   Hesse\n\n  ma   trận  '
    const normalized = normalizeText(nfd)

    expect(normalized).toBe('ma trận Hesse\nma trận')
    // Check if canonical NFC
    expect(normalized.isWellFormed ? normalized.isWellFormed() : true).toBe(true)
    expect(normalized).toBe(normalized.normalize('NFC'))
  })

  it('tokenizes Vietnamese text accurately', () => {
    const text = 'Ma trận Hesse!'
    const tokens = tokenizeVi(text)
    expect(tokens).toEqual(['ma', 'trận', 'hesse'])
  })

  it('handles punctuation, math symbols, and mixed characters', () => {
    const text = 'Hàm f(x, y) = x^2 + 2xy + y^2: cực trị địa phương?'
    const tokens = tokenizeVi(text)
    expect(tokens).toContain('hàm')
    expect(tokens).toContain('f')
    expect(tokens).toContain('x')
    expect(tokens).toContain('y')
    expect(tokens).toContain('cực')
    expect(tokens).toContain('trị')
  })
})
