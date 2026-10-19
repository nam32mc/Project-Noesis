import { describe, it, expect } from 'vitest'
import { scoreQuiz } from './quiz-scorer'

describe('quiz-scorer', () => {
  it('correctly calculates score for all correct answers', () => {
    const correct = [0, 1, 2, 3]
    const answers = [0, 1, 2, 3]
    const res = scoreQuiz(correct, answers)
    expect(res.score).toBe(4)
    expect(res.total).toBe(4)
    expect(res.percentage).toBe(100)
    expect(res.details.every((d) => d.isCorrect)).toBe(true)
  })

  it('handles mixed correct, incorrect, and unanswered questions', () => {
    const correct = [0, 1, 2, 3]
    const answers = [0, 2, null, 3]
    const res = scoreQuiz(correct, answers)
    expect(res.score).toBe(2)
    expect(res.total).toBe(4)
    expect(res.percentage).toBe(50)

    expect(res.details[0].isCorrect).toBe(true)
    expect(res.details[1].isCorrect).toBe(false)
    expect(res.details[1].selected).toBe(2)
    expect(res.details[2].isCorrect).toBe(false)
    expect(res.details[2].selected).toBeNull()
    expect(res.details[3].isCorrect).toBe(true)
  })

  it('handles empty questions list', () => {
    const res = scoreQuiz([], [])
    expect(res.score).toBe(0)
    expect(res.total).toBe(0)
    expect(res.percentage).toBe(0)
    expect(res.details).toHaveLength(0)
  })
})
