import { randomUUID } from 'crypto'
import { basename } from 'path'
import type { Content } from '@google/genai'
import type {
  ChatEvent,
  ChatMessage,
  AnswerDepth,
  ActiveViewerContext,
  SearchScope
} from '@shared/types'
import { extractVisualLesson, buildPreviousLessonSnippet } from '@shared/visual-lesson'
import { extractVisualSpec, VisualSpecSchema } from '@shared/visual-spec'
import { getDb } from '../db/connection'
import {
  countByWorkspace,
  getChunksByPageRange,
  getSampleChunksByFile,
  getSiblingChunks,
  type ChunkRow
} from '../db/chunk-repo'
import { listFilesByWorkspace } from '../db/file-repo'
import { addMessage } from '../db/chat-repo'
import { retrieveRows } from '../retrieval/retrieve-rows'
import { isRerankEnabled } from '../ai/rerank'
import { condenseQuestion, needsCondense } from '../ai/condense'
import {
  parseQuotedInput,
  mergeWithActiveFileBoost,
  orderWithSiblings
} from '../core/rag-helpers'
import { streamText, streamTextWithTools, type ToolDefinition } from '../ai/generate'
import { getProvider } from '../ai/client'
import { buildChitchatSystem, buildSystemPrompt } from '../ai/prompts'
import { buildContextBlock, buildUserMessage, toSourceRef } from './context-builder'
import { normalizeCitations } from '../core/citations'
import {
  classifyQuickIntent,
  normalizeVietnamese,
  shouldGenerateVisual
} from '../core/intent'
import { validateVisualSpecMath } from '../core/validate-visual-spec'
import { stripThinking } from '../core/think-filter'
import { renderLessonMathInHtml } from '../core/render-lesson-math'
import { loadLesson, persistLesson } from '../ipc/lesson'
import { logger } from '../logger'

export interface RagRequest {
  requestId: string
  sessionId: string
  workspaceId: string
  text: string
  mode: 'rag' | 'socratic' | 'visual'
  depth?: AnswerDepth
  scope?: SearchScope
  reveal: boolean
  activeContext?: ActiveViewerContext
  history: ChatMessage[]
}

const DEICTIC_SCREEN_RE =
  /\b(trang nay|doan nay|slide nay|bai nay|phan nay|vi du nay|dinh ly nay|cong thuc nay|tren man hinh|dang mo|hien tai)\b/
const NEEDS_FULL_DERIVATION_RE =
  /\b(chung minh|giai bai|bai tap|vi du|tung buoc|chi tiet|day du)\b/

function buildHarnessTools(hasIndex: boolean, isVisual: boolean): ToolDefinition[] {
  const tools: ToolDefinition[] = []
  if (hasIndex) {
    tools.push({
      name: 'read_page_range',
      description:
        'Đọc trọn vẹn nội dung các trang liên tiếp (tối đa 3 trang) của một tệp trong workspace khi các đoạn trích sẵn bị cắt ngang chứng minh hoặc bài tập.',
      parameters: {
        type: 'object',
        properties: {
          fileName: { type: 'string', description: 'Tên tệp tài liệu trong workspace' },
          fromPage: { type: 'integer', description: 'Trang bắt đầu (từ 1)' },
          toPage: { type: 'integer', description: 'Trang kết thúc (tối đa fromPage + 2)' }
        },
        required: ['fileName', 'fromPage', 'toPage']
      }
    })
    tools.push({
      name: 'search_workspace',
      description:
        'Tìm kiếm bổ sung trong tài liệu của workspace bằng truy vấn mới khi các đoạn trích ban đầu còn thiếu định nghĩa, ký hiệu hoặc bài liên quan.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Từ khóa hoặc câu hỏi cần tìm thêm' },
          fileName: {
            type: 'string',
            description: 'Tùy chọn: chỉ định tên tệp cần giới hạn tìm kiếm'
          }
        },
        required: ['query']
      }
    })
  }
  if (isVisual) {
    tools.push({
      name: 'render_visual',
      description:
        'Tạo bài giảng tương tác theo 1 trong 4 dạng chuẩn của Component Catalog (algo_stepper, calculus_2d, linalg_2d, concept_graph). Có thể gọi đồng thời cùng phần giảng chữ trong cùng 1 lượt.',
      parameters: {
        type: 'object',
        properties: {
          spec: {
            type: 'object',
            description: 'Đối tượng JSON VisualSpec hợp lệ với trường kind'
          }
        },
        required: ['spec']
      }
    })
  }
  return tools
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

  const parsedInput = parseQuotedInput(req.text)
  const quickIntent = classifyQuickIntent(
    parsedInput.userQuestion,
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
  const isVisual = req.mode === 'visual' && shouldGenerateVisual(parsedInput.userQuestion)
  const effectiveMode: 'rag' | 'socratic' | 'visual' = isVisual
    ? 'visual'
    : req.mode === 'visual'
      ? 'rag'
      : req.mode
  const depth: AnswerDepth = req.depth ?? 'detailed'
  const wantK = isLocal ? (isVisual ? 3 : 4) : isVisual ? 6 : 7
  const activeCtx = req.activeContext
  const activeDocFile = activeCtx?.fileId ? wsFiles.find((f) => f.id === activeCtx.fileId) : undefined
  const scope: SearchScope = req.scope === 'active_file' && activeDocFile ? 'active_file' : 'workspace'

  // Lấy câu hỏi độc lập nếu có lịch sử + ngữ cảnh đang mở
  const tCondense = Date.now()
  const willCondense = req.history.length > 0 && needsCondense(parsedInput.searchQuery)
  if (willCondense) {
    emit({ requestId: req.requestId, type: 'status', text: 'Đang phân tích ngữ cảnh câu hỏi...' })
  }
  const standalone = req.history.length
    ? await condenseQuestion(req.history, parsedInput.searchQuery, signal, activeCtx)
    : parsedInput.searchQuery
  const condenseMs = req.history.length ? Date.now() - tCondense : 0

  // Ưu tiên đúng file nếu người dùng nhắc trực tiếp tên tệp (kể cả khi gõ không dấu)
  const qNorm = normalizeVietnamese(`${parsedInput.searchQuery} ${standalone}`)
  const mentionedFiles = wsFiles.filter((f) => {
    const nameNorm = normalizeVietnamese(f.name)
    const stemNorm = nameNorm.replace(/\.[^.]+$/, '')
    return qNorm.includes(nameNorm) || (stemNorm.length >= 4 && qNorm.includes(stemNorm))
  })

  // Truy xuất qua Hybrid search (FTS5 + Vec0 + RRF), hỗ trợ scope `active_file` và boost file đang mở
  const tRetrieve = Date.now()
  let rows: ChunkRow[] = []
  let activeFileNotice = ''

  if (hasIndex) {
    if (scope === 'active_file' && activeDocFile) {
      emit({
        requestId: req.requestId,
        type: 'status',
        text: `Đang tìm trong "${activeDocFile.name}"...`
      })
      if (activeDocFile.chunkCount === 0) {
        if (activeDocFile.status === 'needs_ocr') {
          activeFileNotice = `[LƯU Ý VỀ TỆP ĐANG MỞ]: Tệp "${activeDocFile.name}" là PDF ảnh quét (cần OCR) nên chưa có dữ liệu văn bản để tra cứu.\n\n`
        } else {
          activeFileNotice = `[LƯU Ý VỀ TỆP ĐANG MỞ]: Tệp "${activeDocFile.name}" chưa được lập chỉ mục (hãy bấm Index ở thanh bên trái trước).\n\n`
        }
      } else {
        rows = await retrieveRows(db, {
          workspaceId: req.workspaceId,
          query: standalone,
          mode: 'hybrid',
          rerank: isRerankEnabled(),
          finalK: wantK,
          fileId: activeDocFile.id,
          signal
        })
      }
    } else {
      emit({
        requestId: req.requestId,
        type: 'status',
        text: activeDocFile
          ? `Đang tìm tài liệu (ưu tiên "${activeDocFile.name}")...`
          : 'Đang tìm trong tài liệu workspace...'
      })
      const globalRows = await retrieveRows(db, {
        workspaceId: req.workspaceId,
        query: standalone,
        mode: 'hybrid',
        rerank: isRerankEnabled(),
        finalK: wantK,
        signal
      })

      if (activeDocFile && activeDocFile.chunkCount > 0 && mentionedFiles.length === 0) {
        // Probe nhanh trong file đang mở (tái sử dụng queryVecCache -> 0 API call embedding)
        const activeRows = await retrieveRows(db, {
          workspaceId: req.workspaceId,
          query: standalone,
          mode: 'hybrid',
          rerank: false,
          finalK: Math.min(4, wantK),
          fileId: activeDocFile.id,
          signal
        })
        rows = mergeWithActiveFileBoost(globalRows, activeRows, wantK)
      } else {
        rows = globalRows
      }
    }
  }
  const retrieveMs = hasIndex ? Date.now() - tRetrieve : 0

  let effectiveRows: ChunkRow[] = rows.slice(0, wantK)
  let mentionedFileNotice = activeFileNotice

  if (mentionedFiles.length > 0 && scope !== 'active_file') {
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
      mentionedFileNotice += `[LƯU Ý VỀ TỆP NGƯỜI DÙNG NHẮC ĐẾN]: ${unindexedNotes.join(' ')} Hãy thông báo rõ tình trạng tệp này cho người dùng (không tự bịa nội dung từ tệp khác).\n\n`
    }
  }

  // Tự nạp trang nguồn nếu người dùng vừa Quote từ 1 trang PDF cụ thể
  if (parsedInput.quotedFileName && parsedInput.quotedPage && hasIndex) {
    const qFileNorm = normalizeVietnamese(parsedInput.quotedFileName)
    const quotedFile = wsFiles.find((f) => {
      const fn = normalizeVietnamese(f.name)
      return fn === qFileNorm || fn.includes(qFileNorm)
    })
    if (quotedFile && quotedFile.chunkCount > 0) {
      const quotedPageChunks = getChunksByPageRange(
        db,
        quotedFile.id,
        parsedInput.quotedPage,
        parsedInput.quotedPage,
        2
      )
      if (quotedPageChunks.length > 0) {
        const seen = new Set(quotedPageChunks.map((c) => c.id))
        effectiveRows = [...quotedPageChunks, ...effectiveRows.filter((r) => !seen.has(r.id))].slice(
          0,
          wantK
        )
      }
    }
  }

  // 1) Active Context Auto-Load (0 API call): nếu người dùng hỏi về "trang này / đoạn này",
  // tự động nạp nội dung trang đang mở + trang kế tiếp lên đầu ngữ cảnh.
  let activeContextNotice = ''
  if (activeCtx?.fileName) {
    activeContextNotice = `[NGỮ CẢNH ĐANG MỞ TRÊN MÀN HÌNH]: Người dùng đang mở tệp "${activeCtx.fileName}"${activeCtx.page ? ` tại trang/slide ${activeCtx.page}` : ''}.\n\n`
    if (
      activeCtx.fileId &&
      activeCtx.page &&
      DEICTIC_SCREEN_RE.test(qNorm) &&
      mentionedFiles.length === 0
    ) {
      const pageChunks = getChunksByPageRange(db, activeCtx.fileId, activeCtx.page, activeCtx.page + 1, 4)
      if (pageChunks.length > 0) {
        const seen = new Set(pageChunks.map((c) => c.id))
        effectiveRows = [...pageChunks, ...effectiveRows.filter((r) => !seen.has(r.id))].slice(
          0,
          wantK
        )
      }
    }
  } else if (activeCtx?.lessonId) {
    activeContextNotice = `[NGỮ CẢNH ĐANG MỞ TRÊN MÀN HÌNH]: Người dùng đang xem bài giảng tương tác "${activeCtx.lessonTitle || activeCtx.lessonId}".\n\n`
  }

  // 2) Sibling Chunk Expansion (0 API call): nối liền chunk kề trước/sau của top-2 nguồn
  // theo đúng thứ tự chunk_index để không bị đứt ngang định lý/chứng minh/công thức.
  if (effectiveRows.length > 0) {
    const siblingBudget = isLocal ? 1 : 2
    const existingIds = new Set(effectiveRows.map((r) => r.id))
    const siblingMap = getSiblingChunks(
      db,
      effectiveRows.slice(0, 2),
      siblingBudget,
      existingIds
    )
    if (siblingMap.size > 0) {
      effectiveRows = orderWithSiblings(effectiveRows, siblingMap, wantK + siblingBudget)
    }
  }

  // 3) Adjacent-Page Expansion (0 API call): với câu hỏi chứng minh / giải bài tập / ví dụ,
  // tự mở rộng thêm trang p+1 của nguồn top-1 nếu vẫn chưa có trong kết quả.
  if (effectiveRows.length > 0 && NEEDS_FULL_DERIVATION_RE.test(qNorm)) {
    const top = effectiveRows[0]
    const nextPageChunks = getChunksByPageRange(db, top.fileId, top.pageEnd + 1, top.pageEnd + 1, 2)
    if (nextPageChunks.length > 0) {
      const seen = new Set(effectiveRows.map((r) => r.id))
      for (const c of nextPageChunks) {
        if (!seen.has(c.id) && effectiveRows.length < wantK + 3) {
          effectiveRows.push(c)
          seen.add(c.id)
        }
      }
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

  // Khi đang ở chế độ Trực quan, ưu tiên bài giảng đang mở (activeContext.lessonId) hoặc
  // bài mô phỏng gần nhất trong phiên để câu hỏi nối tiếp biết bài trước đã vẽ gì.
  let previousLessonNotice = ''
  let hasPreviousLesson = false
  if (isVisual) {
    const candidateIds: string[] = []
    if (activeCtx?.lessonId) candidateIds.push(activeCtx.lessonId)
    for (let i = req.history.length - 1; i >= 0; i--) {
      const m = req.history[i]
      if (m.role !== 'assistant') continue
      const match = /\(lesson:([a-zA-Z0-9-]+)\)/.exec(m.content)
      if (match && !candidateIds.includes(match[1])) candidateIds.push(match[1])
    }
    for (const lid of candidateIds) {
      const prevLesson = loadLesson(lid)
      if (prevLesson) {
        const snippet = prevLesson.spec
          ? JSON.stringify(prevLesson.spec, null, 2)
          : buildPreviousLessonSnippet(prevLesson.html, isLocal ? 2000 : 4800)
        previousLessonNotice =
          `=== MÔ PHỎNG TRƯỚC ĐÓ TRONG PHIÊN NÀY (Tiêu đề: ${prevLesson.title}) ===\n` +
          `${snippet}\n=== HẾT MÔ PHỎNG TRƯỚC ĐÓ ===\n\n`
        hasPreviousLesson = true
        break
      }
    }
  }

  const userText = `${activeContextNotice}${mentionedFileNotice}${previousLessonNotice}${baseUserText}`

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
    mode: effectiveMode,
    depth,
    isLocal,
    reveal: req.reveal,
    hasPreviousLesson
  })

  const harnessTools = buildHarnessTools(hasIndex, isVisual)
  let firstTokenMs: number | null = null
  const turn1 = await streamTextWithTools(
    {
      system,
      contents,
      temperature: depth === 'detailed' || isVisual ? 0.3 : 0.2,
      maxTokens: !isLocal ? (isVisual || depth === 'detailed' ? 8192 : 4096) : undefined,
      tools: harnessTools
    },
    (t) => {
      if (firstTokenMs === null) firstTokenMs = Date.now() - t0
      emit({ requestId: req.requestId, type: 'token', text: t })
    },
    signal
  )

  let full = turn1.text
  const allToolCalls = [...turn1.toolCalls]
  let toolStepsUsed = 0

  // Bounded Tool Loop (tối đa 1 bước read_page_range hoặc search_workspace — không lặp vô tận hay đốt quota)
  const retrievalCall = turn1.toolCalls.find(
    (tc) => tc.name === 'read_page_range' || tc.name === 'search_workspace'
  )
  if (retrievalCall && hasIndex && !signal.aborted) {
    toolStepsUsed = 1
    let extraRows: ChunkRow[] = []
    let toolLabel = ''

    if (retrievalCall.name === 'read_page_range') {
      const reqFileName = String(retrievalCall.args.fileName ?? '').trim()
      const fromPage = Math.max(1, Number(retrievalCall.args.fromPage) || 1)
      const toPage = Math.min(
        fromPage + 2,
        Math.max(fromPage, Number(retrievalCall.args.toPage) || fromPage)
      )
      const reqNorm = normalizeVietnamese(reqFileName)
      const matchedFile =
        wsFiles.find((f) => {
          const fn = normalizeVietnamese(f.name)
          const stem = fn.replace(/\.[^.]+$/, '')
          return reqNorm && (fn.includes(reqNorm) || reqNorm.includes(stem))
        }) ??
        (activeCtx?.fileId ? wsFiles.find((f) => f.id === activeCtx.fileId) : undefined)

      if (matchedFile) {
        toolLabel = `read_page_range("${matchedFile.name}", trang ${fromPage}..${toPage})`
        emit({
          requestId: req.requestId,
          type: 'status',
          text: `AI đang đọc thêm ${matchedFile.name} (trang ${fromPage}–${toPage})...`
        })
        extraRows = getChunksByPageRange(db, matchedFile.id, fromPage, toPage, 6)
      }
    } else {
      const subQuery = String(retrievalCall.args.query ?? '').trim() || parsedInput.userQuestion
      const reqFileName = String(retrievalCall.args.fileName ?? '').trim()
      const reqNorm = normalizeVietnamese(reqFileName)
      const targetFile = reqNorm
        ? wsFiles.find((f) => {
            const fn = normalizeVietnamese(f.name)
            const stem = fn.replace(/\.[^.]+$/, '')
            return fn.includes(reqNorm) || reqNorm.includes(stem)
          })
        : scope === 'active_file' && activeDocFile
          ? activeDocFile
          : undefined

      toolLabel = `search_workspace("${subQuery}"${targetFile ? `, "${targetFile.name}"` : ''})`
      emit({
        requestId: req.requestId,
        type: 'status',
        text: `AI đang tra cứu thêm: "${subQuery.slice(0, 48)}"...`
      })
      extraRows = await retrieveRows(db, {
        workspaceId: req.workspaceId,
        query: subQuery,
        mode: 'hybrid',
        rerank: false,
        finalK: 4,
        fileId: targetFile?.id,
        signal
      })
    }

    const seenIds = new Set(effectiveRows.map((r) => r.id))
    const added: ChunkRow[] = []
    for (const r of extraRows) {
      if (!seenIds.has(r.id)) {
        effectiveRows.push(r)
        seenIds.add(r.id)
        added.push(r)
      }
    }

    if (toolLabel && (added.length > 0 || !turn1.text.trim())) {
      let extraBlock = 'Không có đoạn tài liệu mới ngoài các nguồn [C1..Cn] đã cung cấp.'
      if (added.length > 0) {
        const startIdx = sources.length
        const newRefs = added.map((r, i) => toSourceRef(r, `C${startIdx + i + 1}`))
        sources.push(...newRefs)
        emit({ requestId: req.requestId, type: 'sources', sources })
        extraBlock = buildContextBlock(
          added.map((r, i) => ({
            ref: `C${startIdx + i + 1}`,
            fileName: basename(r.relPath),
            label: r.label,
            content: r.content
          }))
        )
      }

      const followContents: Content[] = [
        ...contents,
        ...(turn1.text.trim() ? [{ role: 'model' as const, parts: [{ text: turn1.text }] }] : []),
        {
          role: 'user',
          parts: [
            {
              text: `Kết quả công cụ ${toolLabel}:\n${extraBlock}\n\nHãy hoàn thiện câu trả lời đầy đủ dựa trên ngữ cảnh hiện có.`
            }
          ]
        }
      ]
      const turn2 = await streamTextWithTools(
        {
          system,
          contents: followContents,
          temperature: depth === 'detailed' || isVisual ? 0.3 : 0.2,
          maxTokens: !isLocal ? (isVisual || depth === 'detailed' ? 8192 : 4096) : undefined,
          tools: isVisual ? harnessTools.filter((t) => t.name === 'render_visual') : undefined
        },
        (t) => {
          if (firstTokenMs === null) firstTokenMs = Date.now() - t0
          emit({ requestId: req.requestId, type: 'token', text: t })
        },
        signal
      )
      full = turn1.text.trim() ? `${turn1.text}\n\n${turn2.text}` : turn2.text
      allToolCalls.push(...turn2.toolCalls)
    }
  }

  const stripped = stripThinking(full)
  let rawForChat = stripped
  if (isVisual) {
    const lessonId = randomUUID()
    const fallbackTitle = req.text.slice(0, 60)
    let lessonSaved = false

    // Ưu tiên 1: Native Tool Call `render_visual` (0 API call thêm!)
    const visualTool = allToolCalls.find((tc) => tc.name === 'render_visual')
    if (visualTool) {
      const candidate =
        visualTool.args && typeof visualTool.args.spec === 'object' && visualTool.args.spec !== null
          ? visualTool.args.spec
          : visualTool.args
      const parsed = VisualSpecSchema.safeParse(candidate)
      if (parsed.success) {
        const mathCheck = validateVisualSpecMath(parsed.data)
        if (mathCheck.ok) {
          const title = (parsed.data.title || fallbackTitle).trim().slice(0, 80)
          persistLesson({
            id: lessonId,
            title,
            html: '',
            spec: parsed.data,
            createdAt: Date.now()
          })
          const cardLink = `[${title.replace(/[[\]]/g, '')}](lesson:${lessonId})`
          rawForChat = stripped.trim()
            ? `${stripped.trim()}\n\n${cardLink}`
            : `Mình đã tạo mô phỏng tương tác cho bạn — nhấn vào thẻ bên dưới để mở ở khung giữa nhé.\n\n${cardLink}`
          lessonSaved = true
        } else {
          logger.warn(`[render_visual tool] Math validation failed: ${mathCheck.error}`)
        }
      }
    }

    // Ưu tiên 2: Fenced `noesis-spec` JSON trong text
    if (!lessonSaved) {
      const specResult = extractVisualSpec(stripped, lessonId, fallbackTitle)
      if (specResult.lesson?.spec) {
        const mathCheck = validateVisualSpecMath(specResult.lesson.spec)
        if (mathCheck.ok) {
          persistLesson(specResult.lesson)
          rawForChat = specResult.contentForChat
          lessonSaved = true
        } else {
          logger.warn(`[VisualSpec] Math validation failed: ${mathCheck.error}`)
        }
      }
    }

    // Ưu tiên 3: Fenced `html` sandbox fallback (có sẵn Chart.js / Math.js / KaTeX offline)
    if (!lessonSaved) {
      const extracted = extractVisualLesson(stripped, lessonId, fallbackTitle)
      if (extracted.lesson) {
        extracted.lesson.html = renderLessonMathInHtml(extracted.lesson.html)
        persistLesson(extracted.lesson)
      }
      rawForChat = extracted.contentForChat
    }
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
    mode: effectiveMode,
    imageThumb: null
  })

  emit({
    requestId: req.requestId,
    type: 'done',
    messageId: msg.id,
    finalText: finalWithStop
  })
  logger.info(
    `[RAG timing] intent=full provider=${provider} mode=${effectiveMode} requestedMode=${req.mode} depth=${depth} chunks=${effectiveRows.length} toolSteps=${toolStepsUsed} tools=${allToolCalls.map((t) => t.name).join(',') || 'none'} condense=${condenseMs}ms retrieve=${retrieveMs}ms firstToken=${firstTokenMs ?? -1}ms total=${Date.now() - t0}ms`
  )
}
