import { describe, it, expect } from 'vitest'
import { rrf } from './rrf'

describe('rrf (Reciprocal Rank Fusion)', () => {
  it('correctly ranks items merged from multiple ranked lists', () => {
    // List 1: [1, 2, 3]
    // List 2: [3, 2, 4]
    // 3 appears at index 2 in list 1 and index 0 in list 2 -> highest combined score
    const result = rrf(
      [
        [1, 2, 3],
        [3, 2, 4]
      ],
      60,
      10
    )
    expect(result).toEqual([3, 2, 1, 4])
  })

  it('preserves order when given a single list', () => {
    const list = [10, 20, 30, 40]
    const result = rrf([list], 60, 10)
    expect(result).toEqual(list)
  })

  it('respects topN cutoff parameter', () => {
    const list = [1, 2, 3, 4, 5, 6, 7]
    const result = rrf([list], 60, 3)
    expect(result).toEqual([1, 2, 3])
  })

  it('handles empty lists gracefully', () => {
    expect(rrf([], 60, 5)).toEqual([])
    expect(rrf([[], []], 60, 5)).toEqual([])
  })

  it('supports weighted RRF prioritizing BM25 over noisy vector list on conflict', () => {
    // List 1 (BM25): [10, 20], List 2 (Vector): [30, 40]
    // With weights [0.7, 0.3], BM25 items outrank Vector items at identical ranks
    const result = rrf(
      [
        [10, 20],
        [30, 40]
      ],
      60,
      4,
      [0.7, 0.3]
    )
    expect(result).toEqual([10, 20, 30, 40])
  })
})
