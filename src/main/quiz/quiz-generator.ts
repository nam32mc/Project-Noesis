import { randomUUID } from 'crypto'
import { basename } from 'path'
import { getDb } from '../db/connection'
import { generateOnce } from '../ai/generate'
import { QUIZ_SYSTEM } from '../ai/prompts'
import { parseQuizJson, shuffleOptions } from '../core/quiz-validate'
import { toSourceRef } from '../rag/context-builder'
import { createQuiz } from '../db/quiz-repo'
import { AppException } from '../ai/errors'
import { QUIZ_MAX_PER_CALL } from '@shared/constants'
import type { Quiz, QuizQuestion, Locator } from '@shared/types'
import type { ChunkRow } from '../db/chunk-repo'

interface RawDbChunk {
  id: number
  fileId: string
  relPath: string
  chunkIndex: number
  content: string
  heading: string
  pageStart: number
  pageEnd: number
  label: string
  locatorJson: string
}

export async function generateQuiz(
  a: {
    workspaceId: string
    fileIds: string[]
    count: number
    difficulty: 'easy' | 'medium' | 'hard'
  },
  signal?: AbortSignal
): Promise<Quiz> {
  const db = getDb()

  if (!a.fileIds || a.fileIds.length === 0) {
    throw new AppException('INVALID_INPUT', 'Vui lòng chọn ít nhất một tệp để tạo đề thi.')
  }

  const placeholders = a.fileIds.map(() => '?').join(',')
  const query = `
    SELECT
      c.id,
      c.file_id as fileId,
      f.rel_path as relPath,
      c.chunk_index as chunkIndex,
      c.content,
      c.heading,
      c.page_start as pageStart,
      c.page_end as pageEnd,
      c.label,
      c.locator_json as locatorJson
    FROM chunks c
    JOIN files f ON c.file_id = f.id
    WHERE f.workspace_id = ?
      AND c.file_id IN (${placeholders})
      AND LENGTH(c.content) >= 300
    ORDER BY c.file_id, c.chunk_index
  `

  const allChunks = db.prepare(query).all(a.workspaceId, ...a.fileIds) as RawDbChunk[]

  if (allChunks.length === 0) {
    throw new AppException(
      'INVALID_INPUT',
      'Các tệp đã chọn chưa có nội dung phù hợp để ra đề. Hãy index tài liệu trước.'
    )
  }

  // Chuyển sang ChunkRow
  const chunkRows: ChunkRow[] = allChunks.map((c) => ({
    id: c.id,
    fileId: c.fileId,
    relPath: c.relPath,
    fileName: basename(c.relPath),
    chunkIndex: c.chunkIndex,
    content: c.content,
    heading: c.heading,
    pageStart: c.pageStart,
    pageEnd: c.pageEnd,
    label: c.label,
    locator: JSON.parse(c.locatorJson) as Locator
  }))

  // Lấy mẫu đều để phủ khắp tài liệu
  const wantPool = Math.min(chunkRows.length, a.count * 2)
  const stride = Math.max(1, Math.floor(chunkRows.length / wantPool))
  const samplePool: ChunkRow[] = []

  for (let i = 0; i < chunkRows.length && samplePool.length < wantPool; i += stride) {
    samplePool.push(chunkRows[i])
  }

  // Xáo trộn samplePool để tránh thiên lệch
  for (let i = samplePool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[samplePool[i], samplePool[j]] = [samplePool[j], samplePool[i]]
  }

  const usedChunkIds = new Set<number>()
  const questions: QuizQuestion[] = []
  const questionChunkIds: (number | null)[] = []
  let remaining = a.count
  let failureCount = 0

  while (remaining > 0 && failureCount < 3) {
    const n = Math.min(QUIZ_MAX_PER_CALL, remaining)
    const availablePool = samplePool.filter((c) => !usedChunkIds.has(c.id))

    if (availablePool.length === 0) {
      break
    }

    const currentBatchChunks = availablePool.slice(0, n * 2)
    const chunkMap = new Map<string, ChunkRow>()
    const contextLines: string[] = []

    currentBatchChunks.forEach((c, idx) => {
      const ref = `C${idx + 1}`
      chunkMap.set(ref, c)
      contextLines.push(`[${ref}] (file: ${c.fileName}, ${c.label})\n${c.content}`)
    })

    const contextBlock = contextLines.join('\n\n---\n\n')
    const userPrompt = `Hãy tạo đúng ${n} câu hỏi trắc nghiệm, độ khó: ${a.difficulty}.
Yêu cầu:
- Mỗi câu có đúng 4 lựa chọn, chỉ 1 đáp án đúng, các lựa chọn gây nhiễu phải hợp lý, không trùng nhau.
- Mỗi câu dựa vào ĐÚNG MỘT đoạn tài liệu; ghi mã đoạn đó ở trường "ref" (ví dụ "C1"). Mỗi đoạn dùng tối đa 1 câu.
- TUYỆT ĐỐI KHÔNG nhắc mã đoạn (C1, C2, [C1], "theo đoạn tài liệu C3"...) trong nội dung "question", "options" hay "explanation". Câu hỏi và giải thích phải tự đủ nghĩa khi đọc độc lập.
- "explanation": 1-3 câu giải thích tại sao đúng, bám sát tài liệu.
- Công thức viết LaTeX trong $...$. Tiếng Việt.
- "correctIndex" là chỉ số 0-3 của đáp án đúng trong "options".
JSON schema:
{"questions":[{"question":"...","options":["...","...","...","..."],"correctIndex":0,"explanation":"...","ref":"C1"}]}

=== ĐOẠN TÀI LIỆU ===
${contextBlock}`

    try {
      const rawText = await generateOnce(
        {
          system: QUIZ_SYSTEM,
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          json: true,
          temperature: 0.4,
          disableThinking: true
        },
        signal
      )

      const parsedQuestions = parseQuizJson(rawText)
      let addedInRound = 0

      for (const q of parsedQuestions) {
        if (addedInRound >= n) break
        const sourceChunk = chunkMap.get(q.ref)
        if (!sourceChunk || usedChunkIds.has(sourceChunk.id)) continue

        usedChunkIds.add(sourceChunk.id)
        const shuffled = shuffleOptions(q)
        const nextIdx = questions.length + 1

        questions.push({
          id: randomUUID(),
          idx: nextIdx,
          question: q.question,
          options: shuffled.options,
          correctIndex: shuffled.correctIndex,
          explanation: q.explanation,
          source: toSourceRef(sourceChunk, q.ref)
        })
        questionChunkIds.push(sourceChunk.id)
        addedInRound++
      }

      if (addedInRound > 0) {
        remaining -= addedInRound
      } else {
        failureCount++
      }
    } catch (err) {
      console.warn('Lượt sinh quiz thất bại, đang thử lại...', err)
      failureCount++
    }
  }

  if (questions.length === 0) {
    throw new AppException(
      'API_ERROR',
      'Không tạo được đề thi trắc nghiệm từ tài liệu đã chọn. Vui lòng thử lại.'
    )
  }

  // Định dạng tiêu đề: "Đề dd/MM HH:mm — Tên file (+n)"
  const now = new Date()
  const dateStr = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  const firstFileName = allChunks[0] ? basename(allChunks[0].relPath) : 'Tài liệu'
  const extraFiles = a.fileIds.length > 1 ? ` (+${a.fileIds.length - 1})` : ''
  const countNote = questions.length < a.count ? ` (${questions.length}/${a.count} câu)` : ''
  const title = `Đề ${dateStr} — ${firstFileName}${extraFiles}${countNote}`

  const quiz: Quiz = {
    id: randomUUID(),
    workspaceId: a.workspaceId,
    title,
    createdAt: Date.now(),
    questions
  }

  createQuiz(quiz, JSON.stringify(a), questionChunkIds)

  return quiz
}
