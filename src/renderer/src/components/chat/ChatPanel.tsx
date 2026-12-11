import React, { useEffect, useRef, useCallback } from 'react'
import { Plus, Trash2, MessageSquare, Bot, HelpCircle, Loader2 } from 'lucide-react'
import { useChatStore } from '../../stores/chatStore'
import { useWorkspaceStore } from '../../stores/workspaceStore'
import { useSideQuestionStore, toAnchorBoxRect } from '../../stores/sideQuestionStore'
import { countOccurrencesBeforeRange, getCleanSelectionText } from '../sideq/anchor-utils'
import { ChatMessage } from './ChatMessage'
import { ChatInput, type ChatInputHandle } from './ChatInput'
import { QuickChips } from './QuickChips'
import { MarkdownView } from './MarkdownView'

export const ChatPanel: React.FC = () => {
  const inputRef = useRef<ChatInputHandle>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const isNearBottomRef = useRef(true)

  const workspace = useWorkspaceStore((s) => s.workspace)
  const sessions = useChatStore((s) => s.sessions)
  const activeSessionId = useChatStore((s) => s.activeSessionId)
  const messages = useChatStore((s) => s.messages)
  const isStreaming = useChatStore((s) => s.isStreaming)
  const streamStatus = useChatStore((s) => s.streamStatus)
  const streamText = useChatStore((s) => s.streamText)
  const streamSources = useChatStore((s) => s.streamSources)

  const loadSessions = useChatStore((s) => s.loadSessions)
  const newSession = useChatStore((s) => s.newSession)
  const selectSession = useChatStore((s) => s.selectSession)
  const deleteSession = useChatStore((s) => s.deleteSession)
  const send = useChatStore((s) => s.send)
  const sideThreads = useSideQuestionStore((s) => s.threads)
  const openZoomDrawer = useSideQuestionStore((s) => s.openZoomDrawer)

  // Tải danh sách phiên chat khi mở workspace
  useEffect(() => {
    if (workspace) {
      void loadSessions(workspace.id)
    }
  }, [workspace, loadSessions])

  // Kiểm tra vị trí scroll của người dùng
  const handleScroll = (): void => {
    const el = scrollRef.current
    if (!el) return
    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    isNearBottomRef.current = distanceToBottom < 80
  }

  // Tự động cuộn xuống đáy khi có tin nhắn mới hoặc stream token
  useEffect(() => {
    if (isNearBottomRef.current && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, streamText])

  const handleSend = useCallback(
    (text: string): void => {
      void send(text)
    },
    [send]
  )

  const handleSelectChip = useCallback((chip: string): void => {
    inputRef.current?.setText(chip)
  }, [])

  const handleChatMouseUp = useCallback(() => {
    setTimeout(() => {
      const sel = window.getSelection()
      if (!sel || sel.isCollapsed) return
      const range = sel.getRangeAt(0)
      const quoteText = getCleanSelectionText(range) || sel.toString().replace(/\s+/g, ' ').trim()
      if (quoteText.length < 2) return
      const startEl =
        range.startContainer.nodeType === 1
          ? (range.startContainer as HTMLElement)
          : range.startContainer.parentElement
      const msgEl = startEl?.closest<HTMLElement>('[data-chat-msg-id]')
      if (!msgEl || !scrollRef.current?.contains(msgEl)) return

      const messageId = msgEl.getAttribute('data-chat-msg-id') || ''
      if (!messageId) return

      const selRect = range.getBoundingClientRect()
      const occurrence = countOccurrencesBeforeRange(msgEl, range, quoteText)
      useSideQuestionStore.getState().setSelectionDraft({
        anchor: {
          kind: 'chat',
          sessionId: activeSessionId || 'default',
          messageId,
          quoteText,
          occurrence
        },
        quoteText,
        rect: toAnchorBoxRect(selRect)
      })
    }, 10)
  }, [activeSessionId])

  const activeSession = sessions.find((s) => s.id === activeSessionId)

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: 'var(--bg)',
        overflow: 'hidden'
      }}
    >
      {/* Header phiên chat */}
      <div
        style={{
          height: '36px',
          background: 'var(--bg-sidebar)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 10px',
          gap: '8px',
          userSelect: 'none',
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: 1, minWidth: 0 }}>
          <MessageSquare size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />

          <select
            value={activeSessionId || ''}
            onChange={(e) => void selectSession(e.target.value)}
            disabled={sessions.length === 0}
            style={{
              flex: 1,
              background: 'transparent',
              color: 'var(--text-strong)',
              border: 'none',
              fontSize: '12px',
              fontWeight: 500,
              outline: 'none',
              cursor: 'pointer',
              textOverflow: 'ellipsis',
              overflow: 'hidden',
              whiteSpace: 'nowrap'
            }}
          >
            {sessions.length === 0 ? (
              <option value="">Chưa có phiên chat</option>
            ) : (
              sessions.map((s) => (
                <option key={s.id} value={s.id} style={{ background: 'var(--bg-card)' }}>
                  {s.title}
                </option>
              ))
            )}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <button
            type="button"
            title="Mở Side Question độc lập (giống Antigravity — không làm loãng chat chính)"
            disabled={!workspace}
            onClick={() => openZoomDrawer(sideThreads[0]?.id ?? null)}
            style={{
              background: sideThreads.length > 0 ? 'rgba(59, 130, 246, 0.14)' : 'transparent',
              border: '1px solid var(--border)',
              color: sideThreads.length > 0 ? '#93c5fd' : 'var(--text-muted)',
              cursor: workspace ? 'pointer' : 'default',
              padding: '3px 7px',
              borderRadius: '5px',
              fontSize: '11px',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              opacity: workspace ? 1 : 0.4
            }}
          >
            <HelpCircle size={12} />
            <span>Side Question</span>
            {sideThreads.length > 0 && (
              <span
                style={{
                  background: '#2563eb',
                  color: '#ffffff',
                  borderRadius: '999px',
                  padding: '0 5px',
                  fontSize: '10px',
                  lineHeight: 1.4
                }}
              >
                {sideThreads.length}
              </span>
            )}
          </button>

          <button
            type="button"
            title="Tạo cuộc trò chuyện mới"
            disabled={!workspace}
            onClick={() => {
              if (workspace) void newSession(workspace.id)
            }}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: workspace ? 'pointer' : 'default',
              padding: '4px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              opacity: workspace ? 0.8 : 0.4
            }}
            onMouseEnter={(e) => {
              if (workspace) e.currentTarget.style.color = 'var(--text-strong)'
            }}
            onMouseLeave={(e) => {
              if (workspace) e.currentTarget.style.color = 'var(--text-muted)'
            }}
          >
            <Plus size={15} />
          </button>

          {activeSessionId && (
            <button
              type="button"
              title="Xóa cuộc trò chuyện này"
              onClick={() => {
                if (confirm(`Bạn có chắc muốn xóa phiên trò chuyện "${activeSession?.title}"?`)) {
                  void deleteSession(activeSessionId)
                }
              }}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                padding: '4px',
                borderRadius: '4px',
                display: 'flex',
                alignItems: 'center',
                opacity: 0.8
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--danger)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Nội dung danh sách tin nhắn */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        onMouseUp={handleChatMouseUp}
        style={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          padding: '8px 0'
        }}
      >
        {messages.length === 0 && !isStreaming ? (
          <QuickChips onSelect={handleSelectChip} />
        ) : (
          messages.map((msg, i) => (
            <ChatMessage key={msg.id} message={msg} isLast={i === messages.length - 1} />
          ))
        )}

        {/* Tin nhắn đang stream của trợ lý */}
        {isStreaming && (
          <div
            style={{
              display: 'flex',
              gap: '10px',
              margin: '12px 0',
              padding: '0 12px',
              alignItems: 'flex-start'
            }}
          >
            <div
              style={{
                width: '26px',
                height: '26px',
                borderRadius: '50%',
                background: 'var(--bg-active)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent)',
                flexShrink: 0,
                marginTop: '2px'
              }}
            >
              <Bot size={15} />
            </div>

            <div
              style={{
                flex: 1,
                background: 'var(--bg-card)',
                border: '1px solid var(--border)',
                borderRadius: '2px 12px 12px 12px',
                padding: '12px 16px',
                boxShadow: '0 1px 4px rgba(0, 0, 0, 0.2)'
              }}
            >
              {streamText ? (
                <>
                  <MarkdownView content={streamText} />
                  <span
                    style={{
                      display: 'inline-block',
                      width: '6px',
                      height: '14px',
                      background: 'var(--accent)',
                      marginLeft: '3px',
                      verticalAlign: 'middle',
                      animation: 'blink 0.8s infinite'
                    }}
                  />
                  {streamStatus && (
                    <div
                      style={{
                        marginTop: '8px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '3px 9px',
                        borderRadius: '999px',
                        background: 'rgba(59, 130, 246, 0.12)',
                        border: '1px solid rgba(59, 130, 246, 0.35)',
                        fontSize: '11px',
                        color: '#93c5fd'
                      }}
                    >
                      <Loader2 size={11} className="animate-spin" />
                      <span>{streamStatus}</span>
                    </div>
                  )}
                </>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    color: 'var(--text-muted)',
                    fontSize: '12px',
                    fontStyle: 'italic'
                  }}
                >
                  <Loader2 size={13} className="animate-spin" />
                  <span>
                    {streamStatus ||
                      (messages[messages.length - 1]?.mode === 'snapshot'
                        ? 'Đang đọc ảnh và suy nghĩ...'
                        : 'Đang tìm kiếm thông tin và suy nghĩ câu trả lời...')}
                  </span>
                </div>
              )}

              {streamSources.length > 0 && (
                <div
                  style={{
                    marginTop: '10px',
                    paddingTop: '6px',
                    borderTop: '1px solid var(--border)',
                    fontSize: '11px',
                    color: 'var(--text-muted)'
                  }}
                >
                  Đã tìm thấy {streamSources.length} đoạn trích dẫn nguồn...
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Ô nhập câu hỏi */}
      <ChatInput ref={inputRef} onSend={handleSend} />
    </div>
  )
}
