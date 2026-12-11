import React, { useRef, useEffect, useState, forwardRef, useImperativeHandle } from 'react'
import { Send, Square, GraduationCap, MessageSquare, Sparkles, X, Image as ImageIcon, FileText } from 'lucide-react'
import { useChatStore } from '../../stores/chatStore'
import { useWorkspaceStore } from '../../stores/workspaceStore'
import { useSideQuestionStore } from '../../stores/sideQuestionStore'
import { formatQuotedMessage } from '../sideq/anchor-utils'
import { FOCUS_CHAT_EVENT } from '../../hooks/useGlobalShortcuts'

export interface ChatInputHandle {
  setText: (val: string) => void
}

interface ChatInputProps {
  onSend: (text: string) => void
}

export const ChatInput = forwardRef<ChatInputHandle, ChatInputProps>(({ onSend }, ref) => {
  const [value, setValue] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const isStreaming = useChatStore((s) => s.isStreaming)
  const cancel = useChatStore((s) => s.cancel)
  const mode = useChatStore((s) => s.mode)
  const setMode = useChatStore((s) => s.setMode)
  const depth = useChatStore((s) => s.depth)
  const setDepth = useChatStore((s) => s.setDepth)
  const scope = useChatStore((s) => s.scope)
  const setScope = useChatStore((s) => s.setScope)
  const workspace = useWorkspaceStore((s) => s.workspace)
  const activeFileId = useWorkspaceStore((s) => s.activeFileId)
  const files = useWorkspaceStore((s) => s.files)
  const filePages = useWorkspaceStore((s) => s.filePages)
  const pendingQuote = useSideQuestionStore((s) => s.pendingQuote)
  const clearPendingQuote = useSideQuestionStore((s) => s.clearPendingQuote)
  const sendSnapshot = useChatStore((s) => s.sendSnapshot)

  useImperativeHandle(ref, () => ({
    setText: (val: string) => {
      setValue(val)
      textareaRef.current?.focus()
    }
  }))

  const submitCurrent = (): void => {
    const trimmed = value.trim()
    if (isStreaming) return
    if (pendingQuote?.kind === 'pdf-image') {
      const q = trimmed || 'Giải thích nội dung trong vùng ảnh trích dẫn này.'
      setValue('')
      const quote = pendingQuote
      clearPendingQuote()
      void sendSnapshot(quote.imageBase64, 'custom', q)
      return
    }
    if (!trimmed) return
    if (pendingQuote && (pendingQuote.kind === 'chat' || pendingQuote.kind === 'pdf-text')) {
      const composed = formatQuotedMessage(pendingQuote, trimmed)
      setValue('')
      clearPendingQuote()
      onSend(composed)
      return
    }
    setValue('')
    onSend(trimmed)
  }

  // Tự động điều chỉnh chiều cao textarea theo nội dung
  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`
  }, [value])

  // Ctrl+K → focus ô chat (plan W9-T5)
  useEffect(() => {
    const focus = (): void => textareaRef.current?.focus()
    window.addEventListener(FOCUS_CHAT_EVENT, focus)
    return () => window.removeEventListener(FOCUS_CHAT_EVENT, focus)
  }, [])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
      e.preventDefault()
      submitCurrent()
    } else if (e.key === 'Enter' && e.ctrlKey) {
      e.preventDefault()
      submitCurrent()
    }
  }

  // Khoá ô nhập khi đang stream — chỉ còn nút Dừng (plan W9-T3 dòng 14)
  const disabled = !workspace || isStreaming
  const activeDocFile =
    activeFileId && !activeFileId.startsWith('lesson:')
      ? files.find((f) => f.id === activeFileId)
      : undefined
  const activeDocPage = activeDocFile ? filePages[activeDocFile.id] : undefined

  return (
    <div
      style={{
        padding: '10px 12px',
        borderTop: '1px solid var(--border)',
        background: 'var(--bg-card)',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px'
      }}
    >
      {/* Active Context Chip & Search Scope Toggle */}
      {activeDocFile && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            padding: '4px 8px',
            background: 'var(--bg)',
            border: '1px solid var(--border)',
            borderRadius: '6px',
            fontSize: '11px'
          }}
        >
          <div
            title={`Đang mở: ${activeDocFile.name}${activeDocPage ? ` · Trang ${activeDocPage}` : ''}`}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              minWidth: 0,
              color: 'var(--text-muted)'
            }}
          >
            <FileText size={12} style={{ color: 'var(--accent)', flexShrink: 0 }} />
            <span
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                color: 'var(--text)'
              }}
            >
              {activeDocFile.name}
            </span>
            {activeDocPage ? <span style={{ flexShrink: 0 }}>· Tr.{activeDocPage}</span> : null}
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '2px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border)',
              borderRadius: '5px',
              padding: '1px',
              flexShrink: 0
            }}
          >
            <button
              type="button"
              onClick={() => setScope('active_file')}
              title="Chỉ tìm và trả lời trong tài liệu đang mở"
              style={{
                padding: '1px 7px',
                fontSize: '10.5px',
                borderRadius: '4px',
                border: 'none',
                background: scope === 'active_file' ? 'var(--accent)' : 'transparent',
                color: scope === 'active_file' ? '#ffffff' : 'var(--text-muted)',
                fontWeight: scope === 'active_file' ? 600 : 400,
                cursor: 'pointer'
              }}
            >
              File này
            </button>
            <button
              type="button"
              onClick={() => setScope('workspace')}
              title="Tìm cả thư mục (vẫn tự động ưu tiên tài liệu đang mở)"
              style={{
                padding: '1px 7px',
                fontSize: '10.5px',
                borderRadius: '4px',
                border: 'none',
                background: scope === 'workspace' ? 'var(--bg-active)' : 'transparent',
                color: scope === 'workspace' ? 'var(--text-strong)' : 'var(--text-muted)',
                fontWeight: scope === 'workspace' ? 600 : 400,
                cursor: 'pointer'
              }}
            >
              Cả thư mục
            </button>
          </div>
        </div>
      )}

      {/* Mode switcher & Answer depth bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '6px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
          <button
            type="button"
            title="Trò chuyện (Mặc định): trợ lý AI tổng hợp — tự đọc tài liệu kèm trích dẫn khi câu hỏi liên quan"
            onClick={() => setMode('rag')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '3px 8px',
              fontSize: '11px',
              borderRadius: 'var(--radius)',
              border: 'none',
              background: mode === 'rag' ? 'var(--bg-active)' : 'transparent',
              color: mode === 'rag' ? 'var(--text-strong)' : 'var(--text-muted)',
              cursor: 'pointer'
            }}
          >
            <MessageSquare size={12} />
            <span>Trò chuyện</span>
          </button>

          <button
            type="button"
            title="Chế độ Trực quan: tự động thiết kế bài giảng HTML & đồ thị tương tác khi câu hỏi phù hợp"
            onClick={() => setMode('visual')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '3px 8px',
              fontSize: '11px',
              borderRadius: 'var(--radius)',
              border: 'none',
              background: mode === 'visual' ? 'var(--bg-active)' : 'transparent',
              color: mode === 'visual' ? 'var(--text-strong)' : 'var(--text-muted)',
              cursor: 'pointer'
            }}
          >
            <Sparkles size={12} style={{ color: mode === 'visual' ? '#f59e0b' : 'inherit' }} />
            <span>Trực quan</span>
          </button>

          <button
            type="button"
            title="Chế độ Socratic: Gợi mở từng bước giúp sinh viên tự tìm ra đáp án"
            onClick={() => setMode('socratic')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '3px 8px',
              fontSize: '11px',
              borderRadius: 'var(--radius)',
              border: 'none',
              background: mode === 'socratic' ? 'var(--bg-active)' : 'transparent',
              color: mode === 'socratic' ? 'var(--text-strong)' : 'var(--text-muted)',
              cursor: 'pointer'
            }}
          >
            <GraduationCap size={12} />
            <span>Gợi mở (Socratic)</span>
          </button>
        </div>

        <div
          role="group"
          aria-label="Độ sâu câu trả lời"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '2px',
            padding: '1px',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)'
          }}
        >
          {(
            [
              {
                id: 'concise',
                label: 'Ngắn',
                title: 'Ngắn gọn: đi thẳng ý chính & công thức cốt lõi'
              },
              {
                id: 'balanced',
                label: 'Vừa',
                title: 'Cân bằng: giải thích rõ khái niệm và ý nghĩa công thức'
              },
              {
                id: 'detailed',
                label: 'Giảng kỹ',
                title:
                  'Giảng chi tiết như gia sư: trực giác → công thức & từng ký hiệu → ví dụ → lưu ý'
              }
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              title={opt.title}
              onClick={() => setDepth(opt.id)}
              style={{
                padding: '2px 7px',
                fontSize: '11px',
                borderRadius: 'calc(var(--radius) - 2px)',
                border: 'none',
                background: depth === opt.id ? 'var(--bg-active)' : 'transparent',
                color: depth === opt.id ? 'var(--text-strong)' : 'var(--text-muted)',
                fontWeight: depth === opt.id ? 600 : 400,
                cursor: 'pointer'
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {pendingQuote && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            padding: '6px 9px',
            background: 'var(--bg)',
            border: '1px solid var(--border)',
            borderLeft: '3px solid var(--accent)',
            borderRadius: '6px',
            fontSize: '11.5px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
            {pendingQuote.kind === 'pdf-image' && pendingQuote.thumbBase64 ? (
              <img
                src={pendingQuote.thumbBase64}
                alt="Ảnh quote"
                style={{
                  width: '38px',
                  height: '28px',
                  objectFit: 'cover',
                  borderRadius: '4px',
                  border: '1px solid var(--border)',
                  background: '#ffffff',
                  flexShrink: 0
                }}
              />
            ) : pendingQuote.kind === 'pdf-image' ? (
              <ImageIcon size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
            ) : null}
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: '10.5px', fontWeight: 600, color: 'var(--accent)' }}>
                {pendingQuote.kind === 'pdf-image'
                  ? `Quote ảnh · ${pendingQuote.fileName} (Trang ${pendingQuote.page})`
                  : pendingQuote.kind === 'pdf-text'
                    ? `Quote PDF · ${pendingQuote.fileName} (Trang ${pendingQuote.page})`
                    : 'Quote từ Chat chính'}
              </div>
              {pendingQuote.kind !== 'pdf-image' && (
                <div
                  style={{
                    color: 'var(--text-muted)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}
                >
                  “{pendingQuote.text}”
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={clearPendingQuote}
            title="Bỏ trích dẫn"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              padding: '2px',
              display: 'flex',
              flexShrink: 0
            }}
          >
            <X size={13} />
          </button>
        </div>
      )}

      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: '8px',
          background: 'var(--bg-input)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius)',
          padding: '6px 10px'
        }}
      >
        <textarea
          ref={textareaRef}
          value={value}
          disabled={disabled}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            !workspace
              ? 'Vui lòng mở thư mục workspace để bắt đầu hỏi đáp...'
              : mode === 'visual'
                ? 'Nhập chủ đề muốn học trực quan, vd: Dạy tôi về đạo hàm... (Enter gửi)'
                : 'Đặt câu hỏi về tài liệu (Enter gửi, Shift+Enter xuống dòng)...'
          }
          rows={1}
          style={{
            flex: 1,
            background: 'transparent',
            border: 'none',
            outline: 'none',
            resize: 'none',
            fontSize: '13px',
            lineHeight: '1.4',
            color: 'var(--text)',
            maxHeight: '120px'
          }}
        />

        {isStreaming ? (
          <button
            type="button"
            title="Dừng sinh câu trả lời"
            onClick={() => cancel()}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '28px',
              height: '28px',
              borderRadius: '4px',
              background: 'var(--danger)',
              color: '#ffffff',
              border: 'none',
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            <Square size={13} fill="#ffffff" />
          </button>
        ) : (
          <button
            type="button"
            title="Gửi câu hỏi"
            disabled={disabled || (!value.trim() && pendingQuote?.kind !== 'pdf-image')}
            onClick={submitCurrent}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '28px',
              height: '28px',
              borderRadius: '4px',
              background:
                (value.trim() || pendingQuote?.kind === 'pdf-image') && !disabled
                  ? 'var(--accent)'
                  : 'transparent',
              color:
                (value.trim() || pendingQuote?.kind === 'pdf-image') && !disabled
                  ? '#ffffff'
                  : 'var(--text-muted)',
              border: 'none',
              cursor:
                (value.trim() || pendingQuote?.kind === 'pdf-image') && !disabled
                  ? 'pointer'
                  : 'default',
              opacity: (value.trim() || pendingQuote?.kind === 'pdf-image') && !disabled ? 1 : 0.4,
              flexShrink: 0,
              transition: 'background 0.15s ease'
            }}
          >
            <Send size={14} />
          </button>
        )}
      </div>
    </div>
  )
})
ChatInput.displayName = 'ChatInput'
