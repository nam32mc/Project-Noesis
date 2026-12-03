import { randomUUID } from 'crypto'
import { basename } from 'path'
import type { Content } from '@google/genai'
import type { ChatEvent, ChatMessage, AnswerDepth } from '@shared/types'
import { extractVisualLesson, stripInjectedLessonScripts } from '@shared/visual-lesson'
import { getDb } from '../db/connection'
import { countByWorkspace, getSampleChunksByFile, type ChunkRow } from '../db/chunk-repo'
import { listFilesByWorkspace } from '../db/file-repo'
import { addMessage } from '../db/chat-repo'
import { retrieveRows } from '../retrieval/retrieve-rows'
import { isRerankEnabled } from '../ai/rerank'
import { condenseQuestion } from '../ai/condense'
import { streamText } from '../ai/generate'
import { getProvider } from '../ai/client'
import { buildChitchatSystem, buildSystemPrompt } from '../ai/prompts'
import { buildContextBlock, buildUserMessage, toSourceRef } from './context-builder'
import { normalizeCitations } from '../core/citations'
import { classifyQuickIntent, normalizeVietnamese } from '../core/intent'
import { stripThinking } from '../core/think-filter'
import { renderLessonMathInHtml } from '../core/render-lesson-math'
import { lessonCache } from '../ipc/lesson'
import { logger } from '../logger'

export interface RagRequest {
  requestId: string
  sessionId: string
  workspaceId: string
  text: string
  mode: 'rag' | 'socratic' | 'visual'
  depth?: AnswerDepth
  reveal: boolean
  history: ChatMessage[]
}

// Chat kiểu IDE-assistant (từ 25/10): luôn trả lời được kể cả chưa index / câu hỏi ngoài
// tài liệu. Có index → truy xuất hybrid (+rerank tuỳ chọn) và gắn ngữ cảnh [C1..Cn];
// không có index hoặc không tìm được đoạn nào → chat thuần, không nguồn.
export async function runRag(
  req: RagRequest,
  emit: (e: ChatEvent) => void,
  signal: AbortSignal
): Promise<void> {
  const t0 = Date.now()
  const db = getDb()
  const provider = getProvider()
  const isLocal = provider === 'local'
  const wsFiles = listFilesByWorkspace(req.workspaceId)

  let lastAssistantMsg: string | undefined
  for (let i = req.history.length - 1; i >= 0; i--) {
    if (req.history[i].role === 'assistant') {
      lastAssistantMsg = req.history[i].content
      break
    }
  }

  const quickIntent = classifyQuickIntent(
    req.text,
    lastAssistantMsg,
    wsFiles.map((f) => f.name)
  )

  if (quickIntent === 'chitchat') {
    const chitchatHistory = req.history
      .slice(-2)
      .map((m) => ({
        role: (m.role === 'user' ? 'user' : 'model') as 'user' | 'model',
        text: stripThinking(m.content).slice(0, 300)
      }))
      .filter((m) => m.text.length > 0)

    const contents: Content[] = [
      ...chitchatHistory.map((m) => ({
        role: m.role,
        parts: [{ text: m.text }]
      })),
      { role: 'user', parts: [{ text: req.text }] }
    ]

    let firstTokenMs: number | null = null
    const full = await streamText(
      {
        system: buildChitchatSystem(wsFiles.map((f) => f.name).slice(0, 3)),
        contents,
        temperature: 0.3,
        maxTokens: isLocal ? 200 : 256
      },
      (t) => {
        if (firstTokenMs === null) firstTokenMs = Date.now() - t0
        emit({ requestId: req.requestId, type: 'token', text: t })
      },
      signal
    )

    const finalText = stripThinking(full)
    const finalWithStop = signal.aborted ? finalText + '\n\n*(đã dừng)*' : finalText
    const msg = addMessage({
      sessionId: req.sessionId,
      role: 'assistant',
      content: finalWithStop,
      sources: [],
      mode: req.mode,
      imageThumb: null
    })

    emit({
      requestId: req.requestId,
      type: 'done',
      messageId: msg.id,
      finalText: finalWithStop
    })
    logger.info(
      `[RAG timing] intent=chitchat provider=${provider} mode=${req.mode} firstToken=${firstTokenMs ?? -1}ms total=${Date.now() - t0}ms`
    )
    return
  }

  const hasIndex = countByWorkspace(db, req.workspaceId) > 0
  const isVisual = req.mode === 'visual'
  const depth: AnswerDepth = req.depth ?? 'detailed'
  const wantK = isLocal ? (isVisual ? 3 : 4) : isVisual ? 6 : 7

  // Lấy câu hỏi độc lập nếu có lịch sử
  const tCondense = Date.now()
  const standalone = req.history.length
    ? await condenseQuestion(req.history, req.text, signal)
    : req.text
  const condenseMs = req.history.length ? Date.now() - tCondense : 0

  // Truy xuất qua Hybrid search (FTS5 + Vec0 + RRF), tuỳ chọn rerank bằng LLM (W10-T1)
  const tRetrieve = Date.now()
  const rows = hasIndex
    ? await retrieveRows(db, {
        workspaceId: req.workspaceId,
        query: standalone,
        mode: 'hybrid',
        rerank: isRerankEnabled(),
        finalK: wantK,
        signal
      })
    : []
  const retrieveMs = hasIndex ? Date.now() - tRetrieve : 0

  // Ưu tiên đúng file nếu người dùng nhắc trực tiếp tên tệp (kể cả khi gõ không dấu)
  const qNorm = normalizeVietnamese(`${req.text} ${standalone}`)
  const mentionedFiles = wsFiles.filter((f) => {
    const nameNorm = normalizeVietnamese(f.name)
    const stemNorm = nameNorm.replace(/\.[^.]+$/, '')
    return qNorm.includes(nameNorm) || (stemNorm.length >= 4 && qNorm.includes(stemNorm))
  })

  let effectiveRows: ChunkRow[] = rows.slice(0, wantK)
  let mentionedFileNotice = ''

  if (mentionedFiles.length > 0) {
    const mentionedIds = new Set(mentionedFiles.map((f) => f.id))
    const indexedMentioned = mentionedFiles.filter((f) => f.chunkCount > 0)

    if (indexedMentioned.length > 0) {
      const scoped: ChunkRow[] = rows.filter((r) => mentionedIds.has(r.fileId))
      const seenIds = new Set(scoped.map((r) => r.id))

      if (scoped.length < wantK) {
        for (const f of indexedMentioned) {
          for (const sample of getSampleChunksByFile(db, f.id, wantK)) {
            if (!seenIds.has(sample.id)) {
              scoped.push(sample)
              seenIds.add(sample.id)
              if (scoped.length >= wantK) break
            }
          }
          if (scoped.length >= wantK) break
        }
      }
      effectiveRows = scoped.slice(0, wantK)
    } else {
      effectiveRows = []
    }

    const unindexedNotes = mentionedFiles
      .filter((f) => f.chunkCount === 0)
      .map((f) => {
        if (f.status === 'needs_ocr') {
          return `Tệp "${f.name}" là PDF dạng ảnh quét (chưa có lớp chữ, cần OCR) nên chưa trích xuất được nội dung văn bản.`
        }
        if (f.status === 'error') {
          return `Tệp "${f.name}" gặp lỗi khi lập chỉ mục (${f.errorMsg || 'không rõ'}).`
        }
        return `Tệp "${f.name}" chưa được lập chỉ mục (hãy bấm Index trước).`
      })
    if (unindexedNotes.length > 0) {
      mentionedFileNotice = `[LƯU Ý VỀ TỆP NGƯỜI DÙNG NHẮC ĐẾN]: ${unindexedNotes.join(' ')} Hãy thông báo rõ tình trạng tệp này cho người dùng (không tự bịa nội dung từ tệp khác).\n\n`
    }
  }

  const sources = effectiveRows.map((r, i) => toSourceRef(r, `C${i + 1}`))
  if (sources.length > 0) {
    emit({ requestId: req.requestId, type: 'sources', sources })
  }

  // Có ngữ cảnh → đóng gói theo template; không → gửi thẳng câu hỏi (CHAT_SYSTEM quy tắc 3)
  const baseUserText =
    sources.length > 0
      ? buildUserMessage(
          buildContextBlock(
            effectiveRows.map((r, i) => ({
              ref: `C${i + 1}`,
              fileName: basename(r.relPath),
              label: r.label,
              content: isLocal && isVisual ? r.content.slice(0, 900) : r.content
            }))
          ),
          req.text
        )
      : req.text

  // Khi đang ở chế độ Trực quan, đính kèm bản mô phỏng gần nhất (nếu còn trong cache) để
  // câu hỏi nối tiếp biết bài trước đã vẽ gì và có thể giải thích/nâng cấp chính xác.
  let previousLessonNotice = ''
  let hasPreviousLesson = false
  if (isVisual && req.history.length > 0) {
    for (let i = req.history.length - 1; i >= 0; i--) {
      const m = req.history[i]
      if (m.role !== 'assistant') continue
      const match = /\(lesson:([a-zA-Z0-9-]+)\)/.exec(m.content)
      if (!match) continue
      const prevLesson = lessonCache.get(match[1])
      if (prevLesson) {
        const cleanHtml = stripInjectedLessonScripts(prevLesson.html).trim()
        const maxSnippet = isLocal ? 1800 : 4500
        const snippet =
          cleanHtml.length > maxSnippet
            ? `${cleanHtml.slice(0, maxSnippet)}\n<!-- ...rút gọn phần cuối... -->`
            : cleanHtml
        previousLessonNotice =
          `=== MÔ PHỎNG TRƯỚC ĐÓ TRONG PHIÊN NÀY (Tiêu đề: ${prevLesson.title}) ===\n` +
          `${snippet}\n=== HẾT MÔ PHỎNG TRƯỚC ĐÓ ===\n\n`
        hasPreviousLesson = true
        break
      }
    }
  }

  const userText = `${mentionedFileNotice}${previousLessonNotice}${baseUserText}`

  const historyLimit = isLocal ? (isVisual ? 2 : 4) : 6
  const historyCharCap = isLocal ? (isVisual ? 350 : 700) : 1500
  const cleanHistory = req.history
    .slice(-historyLimit)
    .map((m) => ({
      role: (m.role === 'user' ? 'user' : 'model') as 'user' | 'model',
      text: stripThinking(m.content).slice(0, historyCharCap)
    }))
    .filter((m) => m.text.length > 0)

  const contents: Content[] = [
    ...cleanHistory.map((m) => ({
      role: m.role,
      parts: [{ text: m.text }]
    })),
    { role: 'user', parts: [{ text: userText }] }
  ]

  const system = buildSystemPrompt({
    mode: req.mode,
    depth,
    isLocal,
    reveal: req.reveal,
    hasPreviousLesson
  })

  let firstTokenMs: number | null = null
  const full = await streamText(
    {
      system,
      contents,
      temperature: depth === 'detailed' || isVisual ? 0.3 : 0.2,
      maxTokens: !isLocal ? (isVisual || depth === 'detailed' ? 8192 : 4096) : undefined
    },
    (t) => {
      if (firstTokenMs === null) firstTokenMs = Date.now() - t0
      emit({ requestId: req.requestId, type: 'token', text: t })
    },
    signal
  )

  const stripped = stripThinking(full)
  let rawForChat = stripped
  if (isVisual) {
    const extracted = extractVisualLesson(stripped, randomUUID(), req.text.slice(0, 60))
    if (extracted.lesson) {
      extracted.lesson.html = renderLessonMathInHtml(extracted.lesson.html)
      lessonCache.set(extracted.lesson)
    }
    rawForChat = extracted.contentForChat
  }

  const { text: finalText } = normalizeCitations(
    rawForChat,
    new Set(sources.map((s) => s.ref))
  )
  const finalWithStop = signal.aborted ? finalText + '\n\n*(đã dừng)*' : finalText

  // Câu trả lời không trích [Cn] nào (chủ động bỏ qua tài liệu vì không liên quan) →
  // không hiển thị nguồn; có trích dẫn thì giữ nguyên danh sách nguồn đã gửi (W9-T1 E2E)
  const cited = sources.filter(
    (s) =>
      new RegExp(`\\[${s.ref}\\]`).test(finalText) || new RegExp(`\\[${s.ref}\\]`).test(stripped)
  )
  const finalSources = cited.length > 0 ? sources : []
  if (finalSources.length !== sources.length) {
    emit({ requestId: req.requestId, type: 'sources', sources: finalSources })
  }

  const msg = addMessage({
    sessionId: req.sessionId,
    role: 'assistant',
    content: finalWithStop,
    sources: finalSources,
    mode: req.mode,
    imageThumb: null
  })

  emit({
    requestId: req.requestId,
    type: 'done',
    messageId: msg.id,
    finalText: finalWithStop
  })
  logger.info(
    `[RAG timing] intent=full provider=${provider} mode=${req.mode} depth=${depth} chunks=${effectiveRows.length} condense=${condenseMs}ms retrieve=${retrieveMs}ms firstToken=${firstTokenMs ?? -1}ms total=${Date.now() - t0}ms`
  )
}
