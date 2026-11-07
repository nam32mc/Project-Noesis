import { describe, it, expect } from 'vitest'
import { applyRanking } from './apply-ranking'

describe('applyRanking', () => {
  it('ranking đầy đủ → sắp xếp đúng', () => {
    expect(applyRanking(3, [3, 1, 2])).toEqual([2, 0, 1])
  })

  it('thiếu phần tử → phần thiếu giữ thứ tự cũ, xếp cuối', () => {
    expect(applyRanking(4, [2])).toEqual([1, 0, 2, 3])
  })

  it('trùng + ngoài phạm vi + số thập phân → bỏ hết giá trị lỗi', () => {
    expect(applyRanking(3, [2, 2, 5, 0, 1.5, -1])).toEqual([1, 0, 2])
  })

  it('rỗng → giữ nguyên thứ tự', () => {
    expect(applyRanking(3, [])).toEqual([0, 1, 2])
  })
})
