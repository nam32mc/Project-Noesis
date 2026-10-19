import { describe, it, expect } from 'vitest'
import { l2normalize, cosine, toBuffer } from './vec-math'

describe('vec-math', () => {
  it('normalizes vector to unit length (L2 norm = 1)', () => {
    const v = [3, 4]
    const normV = l2normalize(v)

    expect(normV.length).toBe(2)
    expect(normV[0]).toBeCloseTo(0.6, 5)
    expect(normV[1]).toBeCloseTo(0.8, 5)

    const length = Math.sqrt(normV[0] * normV[0] + normV[1] * normV[1])
    expect(length).toBeCloseTo(1, 5)
  })

  it('computes cosine similarity accurately', () => {
    const v = [1, 2, 3]
    const normV = l2normalize(v)

    // Self similarity is 1.0
    expect(cosine(normV, normV)).toBeCloseTo(1.0, 5)

    // Orthogonal vectors have similarity 0.0
    const a = new Float32Array([1, 0, 0])
    const b = new Float32Array([0, 1, 0])
    expect(cosine(a, b)).toBeCloseTo(0.0, 5)

    // Opposite vectors have similarity -1.0
    const c = new Float32Array([-1, 0, 0])
    expect(cosine(a, c)).toBeCloseTo(-1.0, 5)
  })

  it('converts Float32Array to Buffer and back correctly', () => {
    const original = new Float32Array([0.123, -0.456, 0.789])
    const buf = toBuffer(original)

    expect(buf.byteLength).toBe(3 * 4) // 3 floats * 4 bytes each = 12 bytes

    const reconstructed = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4)
    expect(reconstructed[0]).toBeCloseTo(0.123, 5)
    expect(reconstructed[1]).toBeCloseTo(-0.456, 5)
    expect(reconstructed[2]).toBeCloseTo(0.789, 5)
  })
})
