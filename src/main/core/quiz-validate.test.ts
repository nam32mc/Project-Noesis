import { describe, it, expect } from 'vitest'
import { parseQuizJson, shuffleOptions, type RawQuestion } from './quiz-validate'

describe('quiz-validate', () => {
  it('parses valid JSON into raw questions', () => {
    const json = JSON.stringify({
      questions: [
        {
          question: 'Ma trận vuông có det(A) khác 0 gọi là ma trận gì?',
          options: ['Khả nghịch', 'Suy biến', 'Đối xứng', 'Đường chéo'],
          correctIndex: 0,
          explanation: 'Ma trận vuông khả nghịch khi và chỉ khi định thức khác 0.',
          ref: 'C1'
        }
      ]
    })
    const res = parseQuizJson(json)
    expect(res).toHaveLength(1)
    expect(res[0].question).toContain('Ma trận vuông')
    expect(res[0].correctIndex).toBe(0)
  })

  it('handles markdown json fence ```json ... ```', () => {
    const validWithFence = `\`\`\`json
    {
      "questions": [
        {
          "question": "Không gian vector R^n có số chiều bằng bao nhiêu?",
          "options": ["n", "n-1", "n+1", "2n"],
          "correctIndex": 0,
          "explanation": "Cơ sở chính tắc gồm n vector độc lập tuyến tính.",
          "ref": "C2"
        }
      ]
    }
    \`\`\``
    const res = parseQuizJson(validWithFence)
    expect(res).toHaveLength(1)
    expect(res[0].ref).toBe('C2')
  })

  it('filters out invalid questions while keeping valid ones', () => {
    const json = JSON.stringify({
      questions: [
        {
          // thiếu question
          options: ['A', 'B', 'C', 'D'],
          correctIndex: 0,
          explanation: 'Giải thích',
          ref: 'C1'
        },
        {
          question: 'Câu hỏi hợp lệ có độ dài hơn 8 ký tự?',
          options: ['A', 'B', 'C', 'D'],
          correctIndex: 1,
          explanation: 'Giải thích chi tiết hơn 5 ký tự',
          ref: 'C2'
        }
      ]
    })
    const res = parseQuizJson(json)
    expect(res).toHaveLength(1)
    expect(res[0].ref).toBe('C2')
  })

  it('filters out questions with duplicate options', () => {
    const json = JSON.stringify({
      questions: [
        {
          question: 'Lựa chọn bị trùng lặp trong đáp án?',
          options: ['Hà Nội', 'Đà Nẵng', 'hà nội', 'Cần Thơ'], // 'Hà Nội' trùng 'hà nội'
          correctIndex: 0,
          explanation: 'Lựa chọn trùng nhau nên bị loại',
          ref: 'C1'
        }
      ]
    })
    const res = parseQuizJson(json)
    expect(res).toHaveLength(0)
  })

  it('filters out questions with wrong option count', () => {
    const json = JSON.stringify({
      questions: [
        {
          question: 'Câu hỏi này chỉ có 3 đáp án?',
          options: ['A', 'B', 'C'],
          correctIndex: 0,
          explanation: 'Giải thích hợp lệ',
          ref: 'C1'
        }
      ]
    })
    const res = parseQuizJson(json)
    expect(res).toHaveLength(0)
  })

  it('throws an error if text is not valid JSON', () => {
    expect(() => parseQuizJson('Đây không phải là JSON')).toThrow()
  })

  it('shuffles options while preserving the correct answer value', () => {
    const q: RawQuestion = {
      question: 'Đạo hàm của hàm số f(x) = sin(x) là?',
      options: ['cos(x)', '-cos(x)', 'tan(x)', '-sin(x)'],
      correctIndex: 0,
      explanation: 'Theo bảng công thức đạo hàm cơ bản.',
      ref: 'C1'
    }

    const originalAnswer = q.options[q.correctIndex] // 'cos(x)'

    // Chạy shuffle với mock rnd cố định
    let step = 0
    const mockRnd = (): number => {
      step++
      return (step * 0.25) % 1
    }

    const shuffled = shuffleOptions(q, mockRnd)
    expect(shuffled.options).toHaveLength(4)
    expect(shuffled.options[shuffled.correctIndex]).toBe(originalAnswer)
  })
})
