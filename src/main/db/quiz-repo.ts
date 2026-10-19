import { randomUUID } from 'crypto'
import { getDb } from './connection'
import type { Quiz, QuizQuestion, QuizSummary, QuizAttemptResult, SourceRef } from '@shared/types'

export function createQuiz(quiz: Quiz, configJson = '{}', chunkIds: (number | null)[] = []): void {
  const db = getDb()
  const insertQuiz = db.prepare(`
    INSERT INTO quizzes (id, workspace_id, title, config_json, created_at)
    VALUES (?, ?, ?, ?, ?)
  `)

  const insertQuestion = db.prepare(`
    INSERT INTO quiz_questions (
      id, quiz_id, idx, question, options_json, correct_index, explanation, chunk_id, source_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)

  db.transaction(() => {
    insertQuiz.run(quiz.id, quiz.workspaceId, quiz.title, configJson, quiz.createdAt)
    quiz.questions.forEach((q, i) => {
      insertQuestion.run(
        q.id,
        quiz.id,
        q.idx,
        q.question,
        JSON.stringify(q.options),
        q.correctIndex,
        q.explanation,
        chunkIds[i] ?? null,
        q.source ? JSON.stringify(q.source) : null
      )
    })
  })()
}

export function getQuiz(id: string): Quiz | null {
  const db = getDb()
  const qRow = db
    .prepare(
      'SELECT id, workspace_id as workspaceId, title, created_at as createdAt FROM quizzes WHERE id = ?'
    )
    .get(id) as { id: string; workspaceId: string; title: string; createdAt: number } | undefined

  if (!qRow) return null

  const rows = db
    .prepare(
      `
      SELECT id, idx, question, options_json as optionsJson, correct_index as correctIndex,
             explanation, source_json as sourceJson
      FROM quiz_questions
      WHERE quiz_id = ?
      ORDER BY idx ASC
    `
    )
    .all(id) as {
    id: string
    idx: number
    question: string
    optionsJson: string
    correctIndex: number
    explanation: string
    sourceJson: string | null
  }[]

  const questions: QuizQuestion[] = rows.map((r) => ({
    id: r.id,
    idx: r.idx,
    question: r.question,
    options: JSON.parse(r.optionsJson) as string[],
    correctIndex: r.correctIndex,
    explanation: r.explanation,
    source: r.sourceJson ? (JSON.parse(r.sourceJson) as SourceRef) : null
  }))

  return {
    id: qRow.id,
    workspaceId: qRow.workspaceId,
    title: qRow.title,
    createdAt: qRow.createdAt,
    questions
  }
}

export function listQuizzes(workspaceId: string): QuizSummary[] {
  const db = getDb()
  const rows = db
    .prepare(
      `
      SELECT
        q.id,
        q.title,
        q.created_at as createdAt,
        (SELECT COUNT(*) FROM quiz_questions qq WHERE qq.quiz_id = q.id) as total,
        (SELECT MAX(score) FROM quiz_attempts qa WHERE qa.quiz_id = q.id) as bestScore,
        (SELECT COUNT(*) FROM quiz_attempts qa WHERE qa.quiz_id = q.id) as attempts
      FROM quizzes q
      WHERE q.workspace_id = ?
      ORDER BY q.created_at DESC
    `
    )
    .all(workspaceId) as {
    id: string
    title: string
    createdAt: number
    total: number
    bestScore: number | null
    attempts: number
  }[]

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    createdAt: r.createdAt,
    total: r.total,
    bestScore: r.bestScore,
    attempts: r.attempts
  }))
}

export function saveAttempt(
  quizId: string,
  answers: (number | null)[],
  score: number,
  total: number
): QuizAttemptResult {
  const db = getDb()
  const attemptId = randomUUID()
  const now = Date.now()

  db.prepare(
    `
    INSERT INTO quiz_attempts (id, quiz_id, answers_json, score, total, submitted_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `
  ).run(attemptId, quizId, JSON.stringify(answers), score, total, now)

  const quiz = getQuiz(quizId)
  const details = (quiz?.questions || []).map((q, idx) => ({
    questionId: q.id,
    chosenIndex: answers[idx] ?? null,
    correct: answers[idx] === q.correctIndex
  }))

  return {
    attemptId,
    score,
    total,
    details
  }
}
