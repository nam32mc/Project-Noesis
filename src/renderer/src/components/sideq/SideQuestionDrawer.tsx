import React, { useState, useRef, useEffect } from 'react'
import { Plus, Trash2, X, Send, HelpCircle, Loader2 } from 'lucide-react'
import { useSideQuestionStore } from '../../stores/sideQuestionStore'
import { useWorkspaceStore } from '../../stores/workspaceStore'
import { MarkdownView } from '../chat/MarkdownView'
import { formatAnchorOriginLabel } from './anchor-utils'

export const SideQuestionDrawer: React.FC = () => {
  const drawerOpen = useSideQuestionStore((s) => s.drawerOpen)
  const zoomedThreadId = useSideQuestionStore((s) => s.zoomedThreadId)
  const threads = useSideQuestionStore((s) => s.threads)
  const streamingText = useSideQuestionStore((s) => s.streamingText)
  const errorByThread = useSideQuestionStore((s) => s.errorByThread)
  const closeDrawer = useSideQuestionStore((s) => s.closeDrawer)
  const openZoomDrawer = useSideQuestionStore((s) => s.openZoomDrawer)
  const createThread = useSideQuestionStore((s) => s.createThread)
  const replyThread = useSideQuestionStore((s) => s.replyThread)
  const deleteThread = useSideQuestionStore((s) => s.deleteThread)

  const workspace = useWorkspaceStore((s) => s.workspace)
  const activeFileId = useWorkspaceStore((s) => s.activeFileId)
  const files = useWorkspaceStore((s) => s.files)
  const filePages = useWorkspaceStore((s) => s.filePages)

  const [input, setInput] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const activeThread = zoomedThreadId ? threads.find((t) => t.id === zoomedThreadId) ?? null : null
  const streamOut = activeThread ? streamingText[activeThread.id] || '' : ''
  const errText = activeThread ? errorByThread[activeThread.id] || '' : ''

  useEffect(() => {
    if (drawerOpen) {
      setTimeout(() => inputRef.current?.focus(), 40)
    }
  }, [drawerOpen, zoomedThreadId])

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [activeThread?.messages.length, streamOut])

  if (!drawerOpen) return null

  const activeFile =
    activeFileId && !activeFileId.startsWith('lesson:')
      ? files.find((f) => f.id === activeFileId)
      : undefined
  const activePage = activeFile ? filePages[activeFile.id] : undefined

  const handleSubmit = async (e?: React.FormEvent): Promise<void> => {
    e?.preventDefault()
    const q = input.trim()
    if (!q || !workspace || submitting) return
    setSubmitting(true)
    setInput('')
    try {
      if (activeThread) {
        await replyThread(activeThread.id, q)
      } else {
        const created = await createThread(
          workspace.id,
          {
            kind: 'standalone',
            fileId: activeFile?.id,
            fileName: activeFile?.name,
            page: activePage
          },
          q
        )
        openZoomDrawer(created.id)
      }
    } catch (err) {
      console.error('Side question submit error:', err)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        background: 'rgba(0, 0, 0, 0.45)',
        display: 'flex',
        justifyContent: 'flex-end'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeDrawer()
      }}
    >
      <div
        style={{
          width: 'min(480px, 92vw)',
          height: '100%',
          background: 'var(--bg-card)',
          borderLeft: '1px solid var(--border)',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '-8px 0 32px rgba(0, 0, 0, 0.5)'
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '10px 14px',
            background: 'var(--bg-sidebar)',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
            <HelpCircle size={16} style={{ color: '#60a5fa', flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-strong)' }}>
                Side Question
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                Hỏi nhanh tách biệt — không làm trôi luồng chat chính
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              onClick={() => openZoomDrawer(null)}
              title="Tạo Side Question độc lập mới"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 8px',
                fontSize: '11px',
                fontWeight: 600,
                background: 'var(--bg-active)',
                color: 'var(--text-strong)',
                border: '1px solid var(--border)',
                borderRadius: '6px',
                cursor: 'pointer'
              }}
            >
              <Plus size={12} />
              <span>Hỏi phụ mới</span>
            </button>
            <button
              type="button"
              onClick={closeDrawer}
              title="Đóng cửa sổ Side Question"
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
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Thread Switcher Bar (nếu đã có Side Question trong workspace) */}
        {threads.length > 0 && (
          <div
            style={{
              padding: '8px 14px',
              borderBottom: '1px solid var(--border)',
              background: 'var(--bg)',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <select
              value={activeThread?.id || ''}
              onChange={(e) => openZoomDrawer(e.target.value || null)}
              style={{
                flex: 1,
                background: 'var(--bg-card)',
                color: 'var(--text-strong)',
                border: '1px solid var(--border)',
                borderRadius: '6px',
                padding: '5px 8px',
                fontSize: '11.5px',
                outline: 'none'
              }}
            >
              <option value="">+ Tạo câu hỏi phụ độc lập mới...</option>
              {threads.map((t) => {
                const firstQ = t.messages[0]?.content ?? 'Side Question'
                const shortQ = firstQ.length > 44 ? `${firstQ.slice(0, 44)}…` : firstQ
                return (
                  <option key={t.id} value={t.id}>
                    [{formatAnchorOriginLabel(t.anchor)}] {shortQ}
                  </option>
                )
              })}
            </select>
            {activeThread && (
              <button
                type="button"
                onClick={() => void deleteThread(activeThread.id)}
                title="Xoá Side Question đang chọn"
                style={{
                  background: 'transparent',
                  border: '1px solid var(--border)',
                  color: '#f87171',
                  borderRadius: '6px',
                  padding: '5px 7px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>
        )}

        {/* Anchor Quote / Image Banner */}
        {activeThread &&
          (activeThread.anchor.kind === 'pdf-text' ||
            activeThread.anchor.kind === 'chat' ||
            activeThread.anchor.kind === 'pdf-image') && (
            <div
              style={{
                padding: '10px 14px',
                borderBottom: '1px solid var(--border)',
                background: 'rgba(245, 158, 11, 0.06)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px'
              }}
            >
              <div style={{ fontSize: '10.5px', fontWeight: 600, color: '#fbbf24' }}>
                Neo tại: {formatAnchorOriginLabel(activeThread.anchor)}
              </div>
              {activeThread.anchor.kind === 'pdf-image' ? (
                activeThread.anchor.thumbBase64 ? (
                  <img
                    src={activeThread.anchor.thumbBase64}
                    alt="Ảnh trích dẫn"
                    style={{
                      maxHeight: '130px',
                      maxWidth: '100%',
                      objectFit: 'contain',
                      alignSelf: 'flex-start',
                      borderRadius: '6px',
                      border: '1px solid var(--border)',
                      background: '#ffffff'
                    }}
                  />
                ) : null
              ) : (
                <div
                  style={{
                    fontSize: '12px',
                    color: 'var(--text)',
                    borderLeft: '2px solid #f59e0b',
                    paddingLeft: '8px',
                    maxHeight: '88px',
                    overflowY: 'auto'
                  }}
                >
                  “{activeThread.anchor.quoteText}”
                </div>
              )}
            </div>
          )}

        {/* Messages */}
        <div
          ref={listRef}
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px'
          }}
        >
          {!activeThread ? (
            <div
              style={{
                margin: 'auto 0',
                textAlign: 'center',
                padding: '24px 16px',
                color: 'var(--text-muted)',
                fontSize: '12.5px',
                lineHeight: 1.6
              }}
            >
              <HelpCircle size={28} style={{ color: '#60a5fa', margin: '0 auto 10px' }} />
              <div style={{ fontWeight: 600, color: 'var(--text-strong)', marginBottom: '4px' }}>
                Hỏi nhanh trong Side Question
              </div>
              <p style={{ margin: 0 }}>
                Dùng để tra nhanh định nghĩa, kiểm tra lại 1 công thức hoặc hỏi ý phụ mà không làm
                trôi cuộc trò chuyện chính.
              </p>
              {activeFile && (
                <div
                  style={{
                    marginTop: '10px',
                    display: 'inline-block',
                    fontSize: '11px',
                    padding: '3px 9px',
                    borderRadius: '999px',
                    background: 'var(--bg)',
                    border: '1px solid var(--border)',
                    color: '#93c5fd'
                  }}
                >
                  Đang mở: {activeFile.name}
                  {activePage ? ` · Trang ${activePage}` : ''}
                </div>
              )}
            </div>
          ) : (
            <>
              {activeThread.messages.map((m) => (
                <div
                  key={m.id}
                  style={{
                    alignSelf: m.role === 'user' ? 'flex-end' : 'stretch',
                    maxWidth: m.role === 'user' ? '86%' : '100%',
                    background: m.role === 'user' ? 'var(--accent)' : 'var(--bg)',
                    color: m.role === 'user' ? '#ffffff' : 'var(--text)',
                    border: m.role === 'user' ? 'none' : '1px solid var(--border)',
                    borderRadius: m.role === 'user' ? '10px 10px 2px 10px' : '10px',
                    padding: '9px 12px',
                    fontSize: '12.5px',
                    lineHeight: 1.55
                  }}
                >
                  {m.role === 'user' ? m.content : <MarkdownView content={m.content} />}
                </div>
              ))}

              {activeThread.status === 'loading' && (
                <div
                  style={{
                    background: 'var(--bg)',
                    border: '1px solid var(--border)',
                    borderRadius: '10px',
                    padding: '9px 12px',
                    fontSize: '12.5px',
                    color: 'var(--text)'
                  }}
                >
                  {streamOut ? (
                    <MarkdownView content={streamOut} />
                  ) : (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        color: 'var(--text-muted)'
                      }}
                    >
                      <Loader2 size={13} className="spin" />
                      <span>Đang suy nghĩ...</span>
                    </span>
                  )}
                </div>
              )}

              {activeThread.status === 'error' && errText && (
                <div
                  style={{
                    background: 'rgba(239, 68, 68, 0.12)',
                    border: '1px solid rgba(239, 68, 68, 0.35)',
                    borderRadius: '8px',
                    padding: '8px 10px',
                    fontSize: '12px',
                    color: '#fca5a5'
                  }}
                >
                  ⚠️ {errText}
                </div>
              )}
            </>
          )}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          style={{
            padding: '10px 12px',
            borderTop: '1px solid var(--border)',
            background: 'var(--bg-sidebar)',
            display: 'flex',
            gap: '8px',
            alignItems: 'flex-end'
          }}
        >
          <textarea
            ref={inputRef}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                void handleSubmit()
              }
            }}
            placeholder={
              activeThread
                ? 'Hỏi tiếp trong luồng phụ này... (Enter gửi)'
                : 'Nhập câu hỏi phụ... (Enter gửi)'
            }
            disabled={!workspace || submitting || activeThread?.status === 'loading'}
            style={{
              flex: 1,
              resize: 'none',
              background: 'var(--bg-input)',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              padding: '7px 10px',
              fontSize: '12.5px',
              color: 'var(--text-strong)',
              outline: 'none',
              fontFamily: 'inherit'
            }}
          />
          <button
            type="submit"
            disabled={!workspace || !input.trim() || submitting || activeThread?.status === 'loading'}
            style={{
              height: '36px',
              padding: '0 12px',
              borderRadius: '8px',
              border: 'none',
              background:
                input.trim() && workspace && activeThread?.status !== 'loading'
                  ? 'var(--accent)'
                  : 'var(--bg-active)',
              color: '#ffffff',
              cursor: input.trim() && workspace ? 'pointer' : 'default',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              fontSize: '12px',
              fontWeight: 600
            }}
          >
            <Send size={13} />
          </button>
        </form>
      </div>
    </div>
  )
}
