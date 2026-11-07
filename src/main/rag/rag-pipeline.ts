import { basename } from 'path'
import type { Content } from '@google/genai'
import type { ChatEvent, ChatMessage } from '@shared/types'
import { getDb } from '../db/connection'
import { countByWorkspace } from '../db/chunk-repo'
import { addMessage } from '../db/chat-repo'
import { retrieveRows } from '../retrieval/retrieve-rows'
import { isRerankEnabled } from '../ai/rerank'
import { condenseQuestion } from '../ai/condense'
import { streamText } from '../ai/generate'
import { CHAT_SYSTEM, SOCRATIC_SYSTEM } from '../ai/prompts'
import { buildContextBlock, buildUserMessage, toSourceRef } from './context-builder'
import { normalizeCitations } from '../core/citations'

export interface RagRequest {
  requestId: string
  sessionId: string
  workspaceId: string
  text: string
  mode: 'rag' | 'socratic'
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
  const db = getDb()
  const hasIndex = countByWorkspace(db, req.workspaceId) > 0

  // Lấy câu hỏi độc lập nếu có lịch sử
  const standalone = req.history.length
    ? await condenseQuestion(req.history, req.text, signal)
    : req.text

  // Truy xuất qua Hybrid search (FTS5 + Vec0 + RRF), tuỳ chọn rerank bằng LLM (W10-T1)
  const rows = hasIndex
    ? await retrieveRows(db, {
        workspaceId: req.workspaceId,
        query: standalone,
        mode: 'hybrid',
        rerank: isRerankEnabled(),
        signal
      })
    : []

  const sources = rows.map((r, i) => toSourceRef(r, `C${i + 1}`))
  if (sources.length > 0) {
    emit({ requestId: req.requestId, type: 'sources', sources })
  }

  // Có ngữ cảnh → đóng gói theo template; không → gửi thẳng câu hỏi (CHAT_SYSTEM quy tắc 3)
  const userText =
    sources.length > 0
      ? buildUserMessage(
          buildContextBlock(
            rows.map((r, i) => ({
              ref: `C${i + 1}`,
              fileName: basename(r.relPath),
              label: r.label,
              content: r.content
            }))
          ),
          req.text
        )
      : req.text

  const contents: Content[] = [
    ...req.history.map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }]
    })),
    { role: 'user', parts: [{ text: userText }] }
  ]

  const system = req.mode === 'socratic' && !req.reveal ? SOCRATIC_SYSTEM : CHAT_SYSTEM

  const full = await streamText(
    { system, contents, temperature: 0.2 },
    (t) => {
      emit({ requestId: req.requestId, type: 'token', text: t })
    },
    signal
  )

  const { text: finalText } = normalizeCitations(full, new Set(sources.map((s) => s.ref)))
  const finalWithStop = signal.aborted ? finalText + '\n\n*(đã dừng)*' : finalText

  // Câu trả lời không trích [Cn] nào (chủ động bỏ qua tài liệu vì không liên quan) →
  // không hiển thị nguồn; có trích dẫn thì giữ nguyên danh sách nguồn đã gửi (W9-T1 E2E)
  const cited = sources.filter((s) => new RegExp(`\\[${s.ref}\\]`).test(finalText))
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
}
