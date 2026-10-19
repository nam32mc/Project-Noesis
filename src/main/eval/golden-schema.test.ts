import { describe, it, expect } from 'vitest'
import { validateGoldenSet } from './golden-schema'

describe('golden-schema', () => {
  it('validates a correct golden set structure', () => {
    const sample = [
      {
        id: 'q001',
        type: 'factual',
        question: 'Định nghĩa ma trận Hesse là gì?',
        ground_truth:
          'Ma trận Hesse là ma trận vuông các đạo hàm riêng cấp hai của hàm nhiều biến.',
        gold: [{ file: 'giai-tich-2/bai3.pdf', page: 14 }]
      },
      {
        id: 'q002',
        type: 'multihop',
        question: 'So sánh điều kiện cực trị tự do và cực trị có điều kiện?',
        ground_truth:
          'Cực trị tự do dùng điều kiện dừng bậc 1 và ma trận Hesse, cực trị có điều kiện dùng nhân tử Lagrange.',
        gold: [
          { file: 'giai-tich-2/bai3.pdf', page: 14 },
          { file: 'giai-tich-2/bai4.pdf', page: 8 }
        ]
      }
    ]

    const parsed = validateGoldenSet(sample)
    expect(parsed).toHaveLength(2)
    expect(parsed[0].type).toBe('factual')
    expect(parsed[1].gold).toHaveLength(2)
  })

  it('rejects invalid types or missing required fields', () => {
    const invalid = [
      {
        id: 'q001',
        type: 'unknown_type',
        question: 'Test',
        ground_truth: 'Ans',
        gold: []
      }
    ]

    expect(() => validateGoldenSet(invalid)).toThrow()
  })
})
