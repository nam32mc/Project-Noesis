import { describe, it, expect } from 'vitest'
import { ratio, contextPrecision, meanCosine } from './gen-metrics'

describe('gen metrics', () => {
  it('ratio: đúng tổng/tổng, mảng rỗng = 0', () => {
    expect(ratio([true, false, true])).toBeCloseTo(2 / 3)
    expect(ratio([])).toBe(0)
  })

  it('contextPrecision: average precision', () => {
    // rel = [T, F, T]: AP = (1/1 + 2/3) / 2
    expect(contextPrecision([true, false, true])).toBeCloseTo((1 + 2 / 3) / 2)
    expect(contextPrecision([false, false])).toBe(0)
  })

  it('meanCosine với vector trực giao/chuẩn hoá', () => {
    const q = new Float32Array([1, 0])
    const vs = [new Float32Array([1, 0]), new Float32Array([0, 1])]
    expect(meanCosine(q, vs)).toBeCloseTo(0.5)
    expect(meanCosine(q, [])).toBe(0)
  })
})
