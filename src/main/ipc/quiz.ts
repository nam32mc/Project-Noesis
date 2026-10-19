import { z } from 'zod'
import { handle } from './register'
import { generateQuiz } from '../quiz/quiz-generator'
import { getQuiz, listQuizzes, saveAttempt } from '../db/quiz-repo'
import { scoreQuiz } from '../core/quiz-scorer'
import { AppException } from '../ai/errors'

export function registerQuizIpc(): void {
  handle(
    'quiz:generate',
    z.object({
      workspaceId: z.string().min(1),
      fileIds: z.array(z.string().min(1)).min(1),
      count: z.number().int().min(1).max(50),
      difficulty: z.enum(['easy', 'medium', 'hard'])
    }),
    async (req) => {
      return generateQuiz(req)
    }
  )

  handle(
    'quiz:get',
    z.object({
      quizId: z.string().min(1)
    }),
    async (req) => {
      const quiz = getQuiz(req.quizId)
      if (!quiz) {
        throw new AppException('NOT_FOUND', `Không tìm thấy đề thi với ID: ${req.quizId}`)
      }
      return quiz
    }
  )

  handle(
    'quiz:submit',
    z.object({
      quizId: z.string().min(1),
      answers: z.array(z.number().int().min(0).max(3).nullable())
    }),
    async (req) => {
      const quiz = getQuiz(req.quizId)
      if (!quiz) {
        throw new AppException('NOT_FOUND', `Không tìm thấy đề thi với ID: ${req.quizId}`)
      }

      if (req.answers.length !== quiz.questions.length) {
        throw new AppException(
          'INVALID_INPUT',
          `Số câu trả lời (${req.answers.length}) không khớp với số câu hỏi trong đề (${quiz.questions.length})`
        )
      }

      const correctIndexes = quiz.questions.map((q) => q.correctIndex)
      const scored = scoreQuiz(correctIndexes, req.answers)

      return saveAttempt(req.quizId, req.answers, scored.score, scored.total)
    }
  )

  handle(
    'quiz:list',
    z.object({
      workspaceId: z.string().min(1)
    }),
    async (req) => {
      return listQuizzes(req.workspaceId)
    }
  )
}
