import { basename } from 'path'
import type { Content } from '@google/genai'
import type { ChatEvent, ChatMessage } from '@shared/types'
import { SEARCH } from '@shared/constants'
import { getDb } from '../db/connection'
import { countByWorkspace, getChunksByIds } from '../db/chunk-repo'
import { addMessage } from '../db/chat-repo'
import { retrieveIds } from '../retrieval/hybrid-search'
import { condenseQuestion } from '../ai/condense'
import { streamText } from '../ai/generate'
import { RAG_SYSTEM, SOCRATIC_SYSTEM } from '../ai/prompts'
import { buildContextBlock, buildUserMessage, toSourceRef } from './context-builder'
import { normalizeCitations } from '../core/citations'
import { AppException } from '../ai/errors'

export interface RagRequest {
  requestId: string
  sessionId: string
  workspaceId: string
  text: string
  mode: 'rag' | 'socratic'
  reveal: boolean
  history: ChatMessage[]
}

export async function runRag(
  req: RagRequest,
  emit: (e: ChatEvent) => void,
  signal: AbortSignal
): Promise<void> {
  const db = getDb()
  if (countByWorkspace(db, req.workspaceId) === 0) {
    throw new AppException(
      'INDEX_REQUIRED',
      'Chưa có dữ liệu. Hãy bấm Index workspace trước khi trò chuyện.'
    )
  }

  // Lấy câu hỏi độc lập nếu có lịch sử
  const standalone = req.history.length
    ? await condenseQuestion(req.history, req.text, signal)
    : req.text

  // Truy xuất danh sách chunks qua Hybrid search (FTS5 + Vec0 + RRF)
  const ids = await retrieveIds(db, req.workspaceId, standalone, 'hybrid', signal)
  const rows = getChunksByIds(db, ids).slice(0, SEARCH.finalTopK)

  if (rows.length === 0) {
    const fallbackText =
      'Không tìm thấy nội dung liên quan trong các tài liệu đã lập chỉ mục của workspace.'
    const msg = addMessage({
      sessionId: req.sessionId,
      role: 'assistant',
      content: fallbackText,
      sources: [],
      mode: req.mode,
      imageThumb: null
    })
    emit({
      requestId: req.requestId,
      type: 'done',
      messageId: msg.id,
      finalText: fallbackText
    })
    return
  }

  const sources = rows.map((r, i) => toSourceRef(r, `C${i + 1}`))
  emit({ requestId: req.requestId, type: 'sources', sources })

  const contextBlock = buildContextBlock(
    rows.map((r, i) => ({
      ref: `C${i + 1}`,
      fileName: basename(r.relPath),
      label: r.label,
      content: r.content
    }))
  )

  const contents: Content[] = [
    ...req.history.map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }]
    })),
    { role: 'user', parts: [{ text: buildUserMessage(contextBlock, req.text) }] }
  ]

  const system = req.mode === 'socratic' && !req.reveal ? SOCRATIC_SYSTEM : RAG_SYSTEM

  const full = await streamText(
    { system, contents, temperature: 0.2 },
    (t) => {
      emit({ requestId: req.requestId, type: 'token', text: t })
    },
    signal
  )

  const { text: finalText } = normalizeCitations(full, new Set(sources.map((s) => s.ref)))
  const finalWithStop = signal.aborted ? finalText + '\n\n*(đã dừng)*' : finalText

  const msg = addMessage({
    sessionId: req.sessionId,
    role: 'assistant',
    content: finalWithStop,
    sources,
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
