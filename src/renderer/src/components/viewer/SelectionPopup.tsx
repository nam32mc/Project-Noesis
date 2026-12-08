import React, { useState } from 'react'
import { Sparkles, Code, HelpCircle, Send, X, MessageSquareQuote, MessageCircleQuestion } from 'lucide-react'

interface SelectionPopupProps {
  capture: string
  onClose: () => void
  onAction: (action: 'explain' | 'latex' | 'quiz' | 'custom', question?: string) => void
  onQuoteToChat?: () => void
  onSideQuestion?: (question: string) => void
}

export const SelectionPopup: React.FC<SelectionPopupProps> = ({
  capture,
  onClose,
  onAction,
  onQuoteToChat,
  onSideQuestion
}) => {
  const [customQuestion, setCustomQuestion] = useState('')

  const handleCustomSubmit = (e: React.FormEvent): void => {
    e.preventDefault()
    if (customQuestion.trim()) {
      onAction('custom', customQuestion.trim())
    }
  }

  return (
    <div
      style={{
        position: 'absolute',
        bottom: '24px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 50,
        background: 'var(--bg-card)',
        border: '1px solid var(--border)',
        borderRadius: '8px',
        padding: '12px 14px',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.7)',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        maxWidth: '420px',
        width: '90%',
        animation: 'fadeIn 0.2s ease-out'
      }}
    >
      {/* Header xem trước ảnh + Nút đóng */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '8px'
        }}
      >
        <div
          style={{
            flex: 1,
            display: 'flex',
            justifyContent: 'center',
            background: '#ffffff',
            borderRadius: '4px',
            padding: '4px',
            overflow: 'hidden'
          }}
        >
          <img
            src={capture}
            alt="Vùng cắt"
            style={{
              maxHeight: '130px',
              maxWidth: '100%',
              objectFit: 'contain',
              display: 'block'
            }}
          />
        </div>

        <button
          type="button"
          title="Huỷ vùng chọn"
          onClick={onClose}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            padding: '2px',
            display: 'flex',
            alignItems: 'center'
          }}
        >
          <X size={16} />
        </button>
      </div>

      {/* 3 nút tác vụ nhanh */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px' }}>
        <button
          type="button"
          onClick={() => onAction('explain')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '5px',
            background: 'var(--bg-active)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)',
            padding: '6px 8px',
            fontSize: '11px',
            color: 'var(--text-strong)',
            cursor: 'pointer'
          }}
        >
          <Sparkles size={13} style={{ color: 'var(--warning)' }} />
          <span>Giải thích</span>
        </button>

        <button
          type="button"
          onClick={() => onAction('latex')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '5px',
            background: 'var(--bg-active)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)',
            padding: '6px 8px',
            fontSize: '11px',
            color: 'var(--text-strong)',
            cursor: 'pointer'
          }}
        >
          <Code size={13} style={{ color: 'var(--accent)' }} />
          <span>Trích LaTeX</span>
        </button>

        <button
          type="button"
          onClick={() => onAction('quiz')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '5px',
            background: 'var(--bg-active)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)',
            padding: '6px 8px',
            fontSize: '11px',
            color: 'var(--text-strong)',
            cursor: 'pointer'
          }}
        >
          <HelpCircle size={13} style={{ color: 'var(--success)' }} />
          <span>Tạo câu hỏi</span>
        </button>
      </div>

      {(onQuoteToChat || onSideQuestion) && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
          {onQuoteToChat && (
            <button
              type="button"
              onClick={onQuoteToChat}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
                background: 'var(--bg)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius)',
                padding: '6px 8px',
                fontSize: '11px',
                color: 'var(--text-strong)',
                cursor: 'pointer'
              }}
            >
              <MessageSquareQuote size={13} style={{ color: 'var(--accent)' }} />
              <span>Quote vào Chat</span>
            </button>
          )}
          {onSideQuestion && (
            <button
              type="button"
              onClick={() =>
                onSideQuestion(
                  customQuestion.trim() || 'Giải thích ngắn gọn nội dung trong vùng ảnh này.'
                )
              }
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '5px',
                background: 'rgba(59, 130, 246, 0.14)',
                border: '1px solid rgba(59, 130, 246, 0.45)',
                borderRadius: 'var(--radius)',
                padding: '6px 8px',
                fontSize: '11px',
                fontWeight: 600,
                color: '#93c5fd',
                cursor: 'pointer'
              }}
            >
              <MessageCircleQuestion size={13} />
              <span>Side Question</span>
            </button>
          )}
        </div>
      )}

      {/* Ô nhập câu hỏi tùy chỉnh */}
      <form
        onSubmit={handleCustomSubmit}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          background: 'var(--bg-input)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius)',
          padding: '4px 8px'
        }}
      >
        <input
          type="text"
          value={customQuestion}
          onChange={(e) => setCustomQuestion(e.target.value)}
          placeholder="Hỏi về vùng này..."
          style={{
            flex: 1,
            background: 'transparent',
            border: 'none',
            outline: 'none',
            fontSize: '12px',
            color: 'var(--text)'
          }}
        />
        <button
          type="submit"
          disabled={!customQuestion.trim()}
          style={{
            background: customQuestion.trim() ? 'var(--accent)' : 'transparent',
            color: customQuestion.trim() ? '#ffffff' : 'var(--text-muted)',
            border: 'none',
            borderRadius: '3px',
            width: '24px',
            height: '24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: customQuestion.trim() ? 'pointer' : 'default'
          }}
        >
          <Send size={12} />
        </button>
      </form>
    </div>
  )
}
