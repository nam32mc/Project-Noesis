import React, { useState, useMemo, useRef, useEffect } from 'react'
import { Bot, Copy, Check, Eye, GraduationCap, Sparkles } from 'lucide-react'
import type { ChatMessage as ChatMessageType, SideQuestionThread, SourceRef } from '@shared/types'
import { MarkdownView } from './MarkdownView'
import { useChatStore } from '../../stores/chatStore'
import { useWorkspaceStore } from '../../stores/workspaceStore'
import { useSideQuestionStore, toAnchorBoxRect } from '../../stores/sideQuestionStore'
import { measureChatQuoteRects, type PixelRect } from '../sideq/anchor-utils'

interface ChatOverlayProps {
  containerRef: React.RefObject<HTMLDivElement | null>
  contentKey: string
  threads: SideQuestionThread[]
  activeThreadId: string | null
  onOpen: (threadId: string, rect: ReturnType<typeof toAnchorBoxRect>) => void
}

const ChatSideQuestionOverlay: React.FC<ChatOverlayProps> = ({
  containerRef,
  contentKey,
  threads,
  activeThreadId,
  onOpen
}) => {
  const [measured, setMeasured] = useState<{
    rectsById: Record<string, PixelRect[]>
    containerWidth: number
  }>({ rectsById: {}, containerWidth: 400 })

  useEffect(() => {
    const el = containerRef.current
    if (!el || threads.length === 0) return

    let rafId = 0
    const measure = (): void => {
      cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(() => {
        const next: Record<string, PixelRect[]> = {}
        for (const t of threads) {
          if (t.anchor.kind !== 'chat') continue
          next[t.id] = measureChatQuoteRects(el, t.anchor.quoteText, t.anchor.occurrence)
        }
        setMeasured({
          rectsById: next,
          containerWidth: el.clientWidth || 400
        })
      })
    }

    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => {
      cancelAnimationFrame(rafId)
      ro.disconnect()
    }
  }, [containerRef, threads, contentKey])

  if (threads.length === 0) return null

  const fallbackThreads = threads.filter((t) => (measured.rectsById[t.id] ?? []).length === 0)

  return (
    <div data-sideq-overlay="true">
      {threads.map((t) => {
        if (t.anchor.kind !== 'chat') return null
        const rects = measured.rectsById[t.id] ?? []
        if (rects.length === 0) return null

        const lastRect = rects[rects.length - 1]
        const isLoading = t.status === 'loading'
        const isError = t.status === 'error'
        const isOpen = activeThreadId === t.id
        const badgeLeft = Math.min(
          lastRect.left + lastRect.width + 2,
          Math.max(18, measured.containerWidth - 22)
        )
        const badgeTop = Math.max(2, lastRect.top - 7)

        return (
          <React.Fragment key={t.id}>
            {rects.map((r, idx) => (
              <div
                key={`${t.id}-r-${idx}`}
                style={{
                  position: 'absolute',
                  left: `${r.left}px`,
                  top: `${r.top}px`,
                  width: `${r.width}px`,
                  height: `${r.height}px`,
                  background: isLoading
                    ? 'rgba(59, 130, 246, 0.18)'
                    : 'rgba(245, 158, 11, 0.2)',
                  borderBottom: isLoading
                    ? '1.5px solid rgba(96, 165, 250, 0.85)'
                    : '1.5px solid rgba(245, 158, 11, 0.9)',
                  borderRadius: '3px',
                  pointerEvents: 'none',
                  zIndex: 1
                }}
              />
            ))}

            <button
              type="button"
              data-sideq-badge={t.id}
              className={isLoading ? 'sideq-dot-pulse' : undefined}
              title={`Side Question cho: "${t.anchor.quoteText}"`}
              onClick={(e) => {
                e.stopPropagation()
                onOpen(t.id, toAnchorBoxRect(e.currentTarget.getBoundingClientRect()))
              }}
              style={{
                position: 'absolute',
                left: `${badgeLeft}px`,
                top: `${badgeTop}px`,
                transform: 'translateX(-35%)',
                zIndex: 6,
                padding: '0px 6px',
                borderRadius: '999px',
                border: isOpen ? '1.5px solid #ffffff' : '1px solid rgba(0, 0, 0, 0.35)',
                background: isLoading ? '#2563eb' : isError ? '#dc2626' : '#f59e0b',
                color: isLoading || isError ? '#ffffff' : '#111827',
                fontSize: '10px',
                fontWeight: 800,
                lineHeight: 1.35,
                letterSpacing: '0.4px',
                cursor: 'pointer',
                pointerEvents: 'auto',
                boxShadow: '0 2px 6px rgba(0, 0, 0, 0.4)'
              }}
            >
              •••
            </button>
          </React.Fragment>
        )
      })}

      {fallbackThreads.length > 0 && (
        <div
          style={{
            marginTop: '8px',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '6px',
            alignItems: 'center'
          }}
        >
          {fallbackThreads.map((t) => {
            if (t.anchor.kind !== 'chat') return null
            const isLoading = t.status === 'loading'
            const isOpen = activeThreadId === t.id
            const shortQuote =
              t.anchor.quoteText.length > 34
                ? `${t.anchor.quoteText.slice(0, 34)}…`
                : t.anchor.quoteText
            return (
              <button
                key={t.id}
                type="button"
                data-sideq-badge={t.id}
                className={isLoading ? 'sideq-dot-pulse' : undefined}
                title={`Side Question cho: "${t.anchor.quoteText}"`}
                onClick={(e) => {
                  e.stopPropagation()
                  onOpen(t.id, toAnchorBoxRect(e.currentTarget.getBoundingClientRect()))
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '2px 8px',
                  borderRadius: '999px',
                  border: isOpen ? '1.5px solid #ffffff' : '1px solid rgba(245, 158, 11, 0.45)',
                  background: isLoading ? 'rgba(37, 99, 235, 0.25)' : 'rgba(245, 158, 11, 0.16)',
                  color: isLoading ? '#93c5fd' : '#fbbf24',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                <span>•••</span>
                <span style={{ fontWeight: 400, opacity: 0.9 }}>“{shortQuote}”</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

interface ChatMessageProps {
  message: ChatMessageType
  isLast?: boolean
}

const ChatMessageInner: React.FC<ChatMessageProps> = ({ message, isLast }) => {
  const [copied, setCopied] = useState(false)
  const [viewingImage, setViewingImage] = useState(false)
  const bubbleRef = useRef<HTMLDivElement>(null)
  const isStreaming = useChatStore((s) => s.isStreaming)
  const send = useChatStore((s) => s.send)
  const jumpToSource = useWorkspaceStore((s) => s.jumpToSource)
  const allSideThreads = useSideQuestionStore((s) => s.threads)
  const openPopover = useSideQuestionStore((s) => s.openPopover)
  const activePopover = useSideQuestionStore((s) => s.activePopover)

  const anchoredThreads = useMemo(
    () => allSideThreads.filter((t) => t.anchor.kind === 'chat' && t.anchor.messageId === message.id),
    [allSideThreads, message.id]
  )

  const isUser = message.role === 'user'

  // Xác định các nguồn được trích theo thứ tự xuất hiện trong nội dung
  const citedCodes = useMemo(() => {
    if (!message.sources || message.sources.length === 0) return []
    const matches = Array.from(message.content.matchAll(/\[(C\d+)\]/g))
    const codes: string[] = []
    for (const m of matches) {
      const code = m[1]
      if (!codes.includes(code)) {
        codes.push(code)
      }
    }
    return codes
  }, [message.content, message.sources])

  const citedSources = useMemo(() => {
    if (!message.sources) return []
    if (citedCodes.length === 0) return []
    const map = new Map(message.sources.map((s) => [s.ref, s]))
    return citedCodes.map((code) => map.get(code)).filter((s): s is SourceRef => Boolean(s))
  }, [message.sources, citedCodes])

  const displaySources = citedSources.length > 0 ? citedSources : message.sources || []
  const sourcesLabel = citedSources.length > 0 ? 'Nguồn:' : 'Nguồn tham khảo:'

  const handleCopy = (): void => {
    void navigator.clipboard.writeText(message.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (isUser) {
    return (
      <>
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            margin: '8px 0',
            padding: '0 12px'
          }}
        >
          <div
            ref={bubbleRef}
            data-chat-msg-id={message.id}
            style={{
              position: 'relative',
              maxWidth: '85%',
              background: 'var(--accent)',
              color: '#ffffff',
              borderRadius: '12px 12px 2px 12px',
              padding: '8px 14px',
              fontSize: '13px',
              lineHeight: '1.5',
              userSelect: 'text',
              wordBreak: 'break-word',
              boxShadow: '0 1px 4px rgba(0, 0, 0, 0.2)'
            }}
          >
            {message.imageThumb && (
              <div style={{ marginBottom: '6px' }}>
                <img
                  src={message.imageThumb}
                  alt="Ảnh đã cắt"
                  onClick={() => setViewingImage(true)}
                  style={{
                    maxWidth: '220px',
                    maxHeight: '140px',
                    borderRadius: '4px',
                    border: '1px solid rgba(255, 255, 255, 0.3)',
                    cursor: 'zoom-in',
                    display: 'block'
                  }}
                />
              </div>
            )}
            {message.content}
            <ChatSideQuestionOverlay
              containerRef={bubbleRef}
              contentKey={message.content}
              threads={anchoredThreads}
              activeThreadId={activePopover?.threadId ?? null}
              onOpen={openPopover}
            />
          </div>
        </div>

        {viewingImage && message.imageThumb && (
          <div
            onClick={() => setViewingImage(false)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0, 0, 0, 0.8)',
              zIndex: 1000,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'zoom-out',
              padding: '24px'
            }}
          >
            <img
              src={message.imageThumb}
              alt="Ảnh phóng to"
              style={{
                maxWidth: '90%',
                maxHeight: '90%',
                borderRadius: '8px',
                boxShadow: '0 8px 32px rgba(0, 0, 0, 0.8)'
              }}
            />
          </div>
        )}
      </>
    )
  }

  return (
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
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          overflow: 'hidden'
        }}
      >
        <div
          ref={bubbleRef}
          data-chat-msg-id={message.id}
          style={{
            position: 'relative',
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: '2px 12px 12px 12px',
            padding: '12px 16px',
            boxShadow: '0 1px 4px rgba(0, 0, 0, 0.2)'
          }}
        >
          {message.mode === 'socratic' && (
            <div data-sideq-ignore="true" style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '8px' }}>
              <span
                style={{
                  fontSize: '10px',
                  padding: '1px 6px',
                  borderRadius: '10px',
                  background: 'rgba(14, 99, 156, 0.2)',
                  color: 'var(--accent)',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px'
                }}
              >
                <GraduationCap size={11} />
                Socratic
              </span>
            </div>
          )}

          {message.mode === 'visual' && (
            <div data-sideq-ignore="true" style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '8px' }}>
              <span
                style={{
                  fontSize: '10px',
                  padding: '1px 6px',
                  borderRadius: '10px',
                  background: 'rgba(245, 158, 11, 0.16)',
                  color: '#f59e0b',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px'
                }}
              >
                <Sparkles size={11} />
                Trực quan
              </span>
            </div>
          )}

          <MarkdownView content={message.content} sources={message.sources} />

          <ChatSideQuestionOverlay
            containerRef={bubbleRef}
            contentKey={message.content}
            threads={anchoredThreads}
            activeThreadId={activePopover?.threadId ?? null}
            onOpen={openPopover}
          />

          {/* Trích dẫn tài liệu (Sources) */}
          {displaySources.length > 0 && (
            <div
              data-sideq-ignore="true"
              style={{
                marginTop: '12px',
                paddingTop: '8px',
                borderTop: '1px solid var(--border)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <span
                style={{
                  fontSize: '11px',
                  color: 'var(--text-muted)',
                  alignSelf: 'center',
                  marginRight: '2px'
                }}
              >
                {sourcesLabel}
              </span>
              {displaySources.map((src) => {
                const num = src.ref.replace(/^C/, '')
                return (
                  <button
                    key={src.ref}
                    type="button"
                    title={`${src.fileName} (${src.label}):\n"${src.snippet}"`}
                    onClick={() => jumpToSource(src)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      background: 'var(--bg-hover)',
                      border: '1px solid var(--border)',
                      borderRadius: '12px',
                      padding: '2px 8px',
                      fontSize: '11px',
                      color: 'var(--accent)',
                      cursor: 'pointer',
                      transition: 'all 0.1s ease',
                      maxWidth: '100%'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = 'var(--accent)'
                      e.currentTarget.style.background = 'var(--bg-active)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = 'var(--border)'
                      e.currentTarget.style.background = 'var(--bg-hover)'
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>{num}</span>
                    <span style={{ opacity: 0.5 }}>·</span>
                    <span
                      style={{
                        maxWidth: '120px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {src.fileName}
                    </span>
                    <span style={{ opacity: 0.5 }}>·</span>
                    <span>{src.label}</span>
                  </button>
                )
              })}
            </div>
          )}

          {/* Nút xem đáp án đầy đủ khi ở chế độ Socratic (hiện ở tin cuối cùng) */}
          {message.mode === 'socratic' && !isStreaming && isLast && (
            <div data-sideq-ignore="true" style={{ marginTop: '10px' }}>
              <button
                type="button"
                onClick={() => void send('Hãy cho tôi đáp án đầy đủ cho câu hỏi trên.', true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  background: 'transparent',
                  border: '1px dashed var(--accent)',
                  borderRadius: 'var(--radius)',
                  color: 'var(--accent)',
                  padding: '4px 10px',
                  fontSize: '11px',
                  cursor: 'pointer'
                }}
              >
                <Eye size={12} />
                <span>Cho tôi đáp án</span>
              </button>
            </div>
          )}
        </div>

        {/* Action bar nhỏ dưới tin nhắn */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingLeft: '4px' }}>
          <button
            type="button"
            title="Sao chép câu trả lời"
            onClick={handleCopy}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              fontSize: '11px',
              cursor: 'pointer',
              padding: '2px 4px'
            }}
          >
            {copied ? <Check size={12} style={{ color: 'var(--success)' }} /> : <Copy size={12} />}
            <span>{copied ? 'Đã sao chép' : 'Sao chép'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}

export const ChatMessage = React.memo(ChatMessageInner)
ChatMessage.displayName = 'ChatMessage'
