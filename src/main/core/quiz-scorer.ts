export interface QuestionScoreDetail {
  questionIndex: number
  selected: number | null
  correct: number
  isCorrect: boolean
}

export interface QuizScoreResult {
  score: number
  total: number
  percentage: number
  details: QuestionScoreDetail[]
}

export function scoreQuiz(correctIndexes: number[], answers: (number | null)[]): QuizScoreResult {
  const total = correctIndexes.length
  let score = 0
  const details: QuestionScoreDetail[] = []

  for (let i = 0; i < total; i++) {
    const correct = correctIndexes[i]
    const selected = answers[i] ?? null
    const isCorrect = selected !== null && selected === correct

    if (isCorrect) {
      score++
    }

    details.push({
      questionIndex: i,
      selected,
      correct,
      isCorrect
    })
  }

  const percentage = total > 0 ? Math.round((score / total) * 100) : 0

  return {
    score,
    total,
    percentage,
    details
  }
}
