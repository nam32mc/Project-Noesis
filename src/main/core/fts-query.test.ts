import { describe, it, expect } from 'vitest'
import { buildFtsQuery } from './fts-query'

describe('buildFtsQuery', () => {
  it('builds query with unigrams and bigrams while excluding stopwords', () => {
    const q = 'ma trận Hesse là gì?'
    const query = buildFtsQuery(q)

    expect(query).not.toBeNull()
    expect(query).toContain('"ma"')
    expect(query).toContain('"trận"')
    expect(query).toContain('"hesse"')
    expect(query).toContain('"ma trận"')
    expect(query).toContain('"trận hesse"')

    // Stopwords must be filtered out
    expect(query).not.toContain('"là"')
    expect(query).not.toContain('"gì"')
  })

  it('returns null if query consists solely of stopwords', () => {
    const q = 'là và của các một những'
    const query = buildFtsQuery(q)
    expect(query).toBeNull()
  })

  it('safely handles special characters without broken quotes or syntax errors', () => {
    const q = 'Hàm f(x)* = "test" / (x + 1)?'
    const query = buildFtsQuery(q)

    expect(query).not.toBeNull()
    expect(query).not.toContain('*')
    expect(query).not.toContain('(')
    expect(query).not.toContain(')')
    expect(query).not.toContain('/')
  })
})
