import React, { useEffect, useRef } from 'react'
import { Maximize2, Trash2, X, Loader2 } from 'lucide-react'
import { useSideQuestionStore } from '../../stores/sideQuestionStore'
import { MarkdownView } from '../chat/MarkdownView'
import { formatAnchorOriginLabel } from './anchor-utils'

export const SideQuestionPopover: React.FC = () => {
  const activePopover = useSideQuestionStore((s) => s.activePopover)
  const threads = useSideQuestionStore((s) => s.threads)
  const streamingText = useSideQuestionStore((s) => s.streamingText)
  const errorByThread = useSideQuestionStore((s) => s.errorByThread)
  const closePopover = useSideQuestionStore((s) => s.closePopover)
  const openZoomDrawer = useSideQuestionStore((s) => s.openZoomDrawer)
  const deleteThread = useSideQuestionStore((s) => s.deleteThread)

  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onMouseDown = (e: MouseEvent): void => {
      const target = e.target as HTMLElement | null
      if (target?.closest('[data-sideq-badge]')) return
      if (rootRef.current && !rootRef.current.contains(target)) {
        closePopover()
      }
    }
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') closePopover()
    }
    window.addEventListener('mousedown', onMouseDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [closePopover])

  if (!activePopover) return null

  const thread = threads.find((t) => t.id === activePopover.threadId)
  if (!thread) return null

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  const width = 360
  const maxHeight = 340
  const left = Math.min(Math.max(activePopover.rect.left, 12), vw - width - 12)
  let top = activePopover.rect.bottom + 8
  if (top + maxHeight > vh - 12) {
    top = Math.max(12, activePopover.rect.top - maxHeight - 8)
  }

  const firstQuestion = thread.messages.find((m) => m.role === 'user')?.content ?? ''
  const lastAssistant = [...thread.messages].reverse().find((m) => m.role === 'assistant')
  const liveText = streamingText[thread.id] || ''
  const errorMsg = errorByThread[thread.id]
  const answerContent =
    thread.status === 'loading'
      ? liveText
      : lastAssistant?.content || (errorMsg ? `⚠️ ${errorMsg}` : '')

  return (
    <div
      ref={rootRef}
      style={{
        position: 'fixed',
        left,
        top,
        width: `${width}px`,
        maxHeight: `${maxHeight}px`,
        zIndex: 95,
        background: 'var(--bg-card)',
        border: '1px solid var(--border)',
        borderRadius: '10px',
        boxShadow: '0 12px 36px rgba(0, 0, 0, 0.65)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: '8px 10px',
          background: 'var(--bg-sidebar)',
          borderBottom: '1px solid var(--border)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
          <span
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              background:
                thread.status === 'loading'
                  ? '#3b82f6'
                  : thread.status === 'error'
                    ? '#ef4444'
                    : '#f59e0b',
              flexShrink: 0
            }}
          />
          <span
            style={{
              fontSize: '11px',
              fontWeight: 600,
              color: 'var(--text-strong)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {formatAnchorOriginLabel(thread.anchor)}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => openZoomDrawer(thread.id)}
            title="Phóng to thành cửa sổ Side Question đầy đủ"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              background: 'var(--accent)',
              color: '#ffffff',
              border: 'none',
              borderRadius: '5px',
              padding: '3px 8px',
              fontSize: '11px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <Maximize2 size={11} />
            <span>Zoom</span>
          </button>
          <button
            type="button"
            onClick={() => void deleteThread(thread.id)}
            title="Xoá ghi chú Side Question này"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              padding: '4px',
              display: 'flex',
              borderRadius: '4px'
            }}
          >
            <Trash2 size={12} />
          </button>
          <button
            type="button"
            onClick={closePopover}
            title="Đóng"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              padding: '4px',
              display: 'flex',
              borderRadius: '4px'
            }}
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {/* Body */}
      <div
        style={{
          padding: '10px 12px',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          fontSize: '12.5px',
          lineHeight: 1.55
        }}
      >
        {thread.anchor.kind === 'pdf-image' && thread.anchor.thumbBase64 && (
          <img
            src={thread.anchor.thumbBase64}
            alt="Ảnh vùng chọn"
            style={{
              maxHeight: '72px',
              maxWidth: '100%',
              objectFit: 'contain',
              alignSelf: 'flex-start',
              borderRadius: '4px',
              border: '1px solid var(--border)',
              background: '#ffffff'
            }}
          />
        )}

        {firstQuestion && (
          <div
            style={{
              fontSize: '11.5px',
              fontWeight: 600,
              color: '#93c5fd',
              background: 'rgba(59, 130, 246, 0.1)',
              padding: '5px 8px',
              borderRadius: '6px'
            }}
          >
            {firstQuestion}
          </div>
        )}

        {thread.status === 'loading' && !answerContent ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              color: 'var(--text-muted)',
              fontSize: '12px'
            }}
          >
            <Loader2 size={13} className="spin" />
            <span>Đang trả lời...</span>
          </div>
        ) : (
          <div style={{ color: 'var(--text)' }}>
            <MarkdownView content={answerContent} />
          </div>
        )}
      </div>

      {/* Footer */}
      <div
        style={{
          padding: '6px 10px',
          background: 'var(--bg-sidebar)',
          borderTop: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '11px',
          color: 'var(--text-muted)'
        }}
      >
        <span>
          {thread.messages.length > 2
            ? `${Math.floor(thread.messages.length / 2)} lượt hỏi đáp`
            : 'Bấm Zoom để hỏi tiếp'}
        </span>
        <button
          type="button"
          onClick={() => openZoomDrawer(thread.id)}
          style={{
            background: 'transparent',
            border: 'none',
            color: '#60a5fa',
            cursor: 'pointer',
            fontSize: '11px',
            fontWeight: 600,
            padding: 0
          }}
        >
          Mở cửa sổ lớn →
        </button>
      </div>
    </div>
  )
}
