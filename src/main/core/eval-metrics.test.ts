import { describe, it, expect } from 'vitest'
import { firstHitRank, hitAtK, mrr } from './eval-metrics'

describe('eval metrics', () => {
  const ranks: (number | null)[] = [1, 3, null, 2]

  it('firstHitRank từ mảng isGold', () => {
    expect(firstHitRank([false, true, false])).toBe(2)
    expect(firstHitRank([false, false])).toBeNull()
  })

  it('Hit@1=0.25, Hit@3=0.75, Hit@5=0.75 trên ranks mẫu', () => {
    expect(hitAtK(ranks, 1)).toBeCloseTo(0.25)
    expect(hitAtK(ranks, 3)).toBeCloseTo(0.75)
    expect(hitAtK(ranks, 5)).toBeCloseTo(0.75)
  })

  it('MRR = (1 + 1/3 + 0 + 1/2) / 4 trên ranks mẫu', () => {
    expect(mrr(ranks)).toBeCloseTo((1 + 1 / 3 + 0 + 1 / 2) / 4)
  })

  it('mảng rỗng → 0, không NaN', () => {
    expect(hitAtK([], 3)).toBe(0)
    expect(mrr([])).toBe(0)
  })
})
