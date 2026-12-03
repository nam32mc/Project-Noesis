import React, { useRef, useEffect, useState, forwardRef, useImperativeHandle } from 'react'
import { Send, Square, GraduationCap, MessageSquare, Sparkles } from 'lucide-react'
import { useChatStore } from '../../stores/chatStore'
import { useWorkspaceStore } from '../../stores/workspaceStore'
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
  const workspace = useWorkspaceStore((s) => s.workspace)

  useImperativeHandle(ref, () => ({
    setText: (val: string) => {
      setValue(val)
      textareaRef.current?.focus()
    }
  }))

  const submitCurrent = (): void => {
    const trimmed = value.trim()
    if (!isStreaming && trimmed) {
      setValue('')
      onSend(trimmed)
    }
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
            title="Chế độ Trực quan (Mặc định): Tự động thiết kế trang bài giảng HTML & đồ thị tương tác mở ở khung giữa"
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
            title="Trò chuyện: trợ lý AI tổng hợp — tự đọc tài liệu kèm trích dẫn khi câu hỏi liên quan"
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
            disabled={disabled || !value.trim()}
            onClick={submitCurrent}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '28px',
              height: '28px',
              borderRadius: '4px',
              background: value.trim() && !disabled ? 'var(--accent)' : 'transparent',
              color: value.trim() && !disabled ? '#ffffff' : 'var(--text-muted)',
              border: 'none',
              cursor: value.trim() && !disabled ? 'pointer' : 'default',
              opacity: value.trim() && !disabled ? 1 : 0.4,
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
