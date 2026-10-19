/**
 * ===================================================================================
 * QUIZ GENERATOR (electron-services/quiz/quiz-generator.ts)
 * ===================================================================================
 * Tạo câu hỏi trắc nghiệm MCQ từ tài liệu học tập qua Gemini API.
 *
 * Pipeline:
 *  1. Tìm chunks liên quan qua Hybrid Search (hoặc random sample toàn bộ workspace)
 *  2. Gọi Gemini với prompt quiz → JSON schema chuẩn
 *  3. Parse JSON → lưu vào DB (quiz_sessions + quiz_questions)
 *  4. Trả về quiz object cho Renderer
 * ===================================================================================
 */

import { randomUUID } from 'crypto'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { getSetting } from '../db/settings-repo'
import { getDb } from '../db/connection'
import { SYSTEM_PROMPTS } from '../llm/prompt-templates'

export interface QuizQuestion {
  id: string
  quiz_id: string
  question: string
  options: string[]        // 4 đáp án A, B, C, D
  correct_index: number    // 0-based
  explanation: string
  source_chunk_id?: string
  source_page?: number
  user_answer?: number     // Filled khi user trả lời
}

export interface QuizSession {
  id: string
  workspace_id: string
  title: string
  score?: number
  created_at: number
  completed_at?: number
  questions: QuizQuestion[]
}

interface RawMCQ {
  question: string
  options: string[]
  correct_index: number
  explanation: string
}

/**
 * Lấy ngẫu nhiên N chunks từ workspace để làm nguồn cho quiz
 */
function sampleChunksForQuiz(workspaceId: string, n = 5): Array<{ id: string; content: string; page_num: number }> {
  const db = getDb()
  return db
    .prepare(
      `SELECT id, content, page_num FROM chunks
       WHERE workspace_id = ? AND length(content) > 100
       ORDER BY RANDOM() LIMIT ?`
    )
    .all(workspaceId, n) as any[]
}

/**
 * Gọi Gemini để tạo MCQ từ context chunks
 */
async function generateMCQFromContext(
  context: string,
  questionCount: number
): Promise<RawMCQ[]> {
  const apiKey = getSetting('gemini_api_key')
  if (!apiKey) throw new Error('Gemini API key chưa được cấu hình. Vào Settings để thêm.')

  const modelName = getSetting('model_name') || 'gemini-2.0-flash'
  const genAI = new GoogleGenerativeAI(apiKey)
  const model = genAI.getGenerativeModel({ model: modelName })

  const prompt = `${SYSTEM_PROMPTS.quiz.replace('{{CONTEXT}}', context)}

Hãy tạo CHÍNH XÁC ${questionCount} câu hỏi trắc nghiệm.
Trả về JSON array với schema sau (KHÔNG kèm markdown code block):
[
  {
    "question": "Câu hỏi...",
    "options": ["Đáp án A", "Đáp án B", "Đáp án C", "Đáp án D"],
    "correct_index": 0,
    "explanation": "Giải thích chi tiết tại sao đáp án đúng và tại sao các đáp án khác sai."
  }
]`

  const result = await model.generateContent(prompt)
  const text = result.response.text().trim()

  // Xử lý trường hợp model vẫn wrap trong markdown code block
  const jsonStr = text.replace(/^```json?\s*/i, '').replace(/\s*```$/i, '').trim()

  try {
    const parsed = JSON.parse(jsonStr)
    if (!Array.isArray(parsed)) throw new Error('Response is not an array')
    return parsed as RawMCQ[]
  } catch (e) {
    console.error('[QuizGenerator] Failed to parse JSON:', jsonStr)
    throw new Error('Không thể phân tích phản hồi từ AI. Thử lại.')
  }
}

/**
 * Tạo quiz session mới cho workspace
 * @param workspaceId  Workspace ID
 * @param title        Tiêu đề quiz (ví dụ: "Quiz Chương 3")
 * @param questionCount Số câu hỏi muốn tạo (mặc định 5)
 * @param chunkIds     Danh sách chunk IDs cụ thể (optional, nếu null thì random)
 */
export async function generateQuiz(
  workspaceId: string,
  title: string,
  questionCount = 5,
  chunkIds?: string[]
): Promise<QuizSession> {
  const db = getDb()

  // Lấy chunks nguồn
  let sourceChunks: Array<{ id: string; content: string; page_num: number }>

  if (chunkIds && chunkIds.length > 0) {
    const placeholders = chunkIds.map(() => '?').join(', ')
    sourceChunks = db
      .prepare(`SELECT id, content, page_num FROM chunks WHERE id IN (${placeholders})`)
      .all(...chunkIds) as any[]
  } else {
    sourceChunks = sampleChunksForQuiz(workspaceId, Math.min(questionCount + 2, 10))
  }

  if (sourceChunks.length === 0) {
    throw new Error('Không có tài liệu nào được index. Hãy index tài liệu trước khi tạo quiz.')
  }

  // Build context
  const context = sourceChunks
    .map((c, i) => `[Đoạn ${i + 1} - Trang ${c.page_num}]:\n${c.content}`)
    .join('\n\n')

  // Gọi AI
  console.log(`[QuizGenerator] Generating ${questionCount} questions for workspace ${workspaceId}`)
  const rawMCQs = await generateMCQFromContext(context, questionCount)

  // Tạo quiz session trong DB
  const quizId = randomUUID()
  const now = Date.now()

  db.prepare(
    `INSERT INTO quiz_sessions (id, workspace_id, title, created_at) VALUES (?, ?, ?, ?)`
  ).run(quizId, workspaceId, title, now)

  // Lưu từng câu hỏi
  const insertQuestion = db.prepare(`
    INSERT INTO quiz_questions (id, quiz_id, question, options_json, correct_index, explanation, source_chunk_id, source_page)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `)

  const questions: QuizQuestion[] = rawMCQs.slice(0, questionCount).map((mcq, i) => {
    const qId = randomUUID()
    const sourceChunk = sourceChunks[i % sourceChunks.length]

    insertQuestion.run(
      qId,
      quizId,
      mcq.question,
      JSON.stringify(mcq.options),
      mcq.correct_index,
      mcq.explanation,
      sourceChunk.id,
      sourceChunk.page_num
    )

    return {
      id: qId,
      quiz_id: quizId,
      question: mcq.question,
      options: mcq.options,
      correct_index: mcq.correct_index,
      explanation: mcq.explanation,
      source_chunk_id: sourceChunk.id,
      source_page: sourceChunk.page_num
    }
  })

  console.log(`[QuizGenerator] Created quiz ${quizId} with ${questions.length} questions`)

  return {
    id: quizId,
    workspace_id: workspaceId,
    title,
    created_at: now,
    questions
  }
}

/**
 * Lưu câu trả lời của user và tính điểm
 */
export function submitQuizAnswers(
  quizId: string,
  answers: Record<string, number>  // { [questionId]: answerIndex }
): { score: number; total: number; percentage: number } {
  const db = getDb()

  const questions = db
    .prepare(`SELECT id, correct_index FROM quiz_questions WHERE quiz_id = ?`)
    .all(quizId) as Array<{ id: string; correct_index: number }>

  const updateAnswer = db.prepare(
    `UPDATE quiz_questions SET user_answer = ? WHERE id = ?`
  )

  let correct = 0
  for (const q of questions) {
    const userAnswer = answers[q.id]
    if (userAnswer !== undefined) {
      updateAnswer.run(userAnswer, q.id)
      if (userAnswer === q.correct_index) correct++
    }
  }

  const total = questions.length
  const percentage = total > 0 ? Math.round((correct / total) * 100) : 0

  // Lưu score và completed_at
  db.prepare(
    `UPDATE quiz_sessions SET score = ?, completed_at = ? WHERE id = ?`
  ).run(percentage, Date.now(), quizId)

  return { score: correct, total, percentage }
}

/**
 * Lấy danh sách quiz sessions của workspace
 */
export function getQuizSessions(workspaceId: string): Omit<QuizSession, 'questions'>[] {
  const db = getDb()
  return db
    .prepare(`SELECT * FROM quiz_sessions WHERE workspace_id = ? ORDER BY created_at DESC`)
    .all(workspaceId) as any[]
}

/**
 * Lấy chi tiết một quiz session (kèm câu hỏi)
 */
export function getQuizDetail(quizId: string): QuizSession | null {
  const db = getDb()
  const session = db
    .prepare(`SELECT * FROM quiz_sessions WHERE id = ?`)
    .get(quizId) as any

  if (!session) return null

  const questions = db
    .prepare(`SELECT * FROM quiz_questions WHERE quiz_id = ? ORDER BY rowid`)
    .all(quizId) as any[]

  return {
    ...session,
    questions: questions.map((q: any) => ({
      ...q,
      options: JSON.parse(q.options_json)
    }))
  }
}
