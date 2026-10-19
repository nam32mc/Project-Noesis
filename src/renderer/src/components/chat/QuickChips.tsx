import React from 'react'
import { Sparkles } from 'lucide-react'

interface QuickChipsProps {
  onSelect: (text: string) => void
}

const CHIPS = [
  'Tóm tắt các khái niệm chính',
  'Liệt kê các định lý quan trọng',
  'Cho ví dụ minh hoạ cụ thể'
]

export const QuickChips: React.FC<QuickChipsProps> = ({ onSelect }) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
        textAlign: 'center',
        gap: '14px'
      }}
    >
      <div
        style={{
          width: '40px',
          height: '40px',
          borderRadius: '50%',
          background: 'var(--bg-card)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--accent)'
        }}
      >
        <Sparkles size={20} />
      </div>

      <div>
        <h4 style={{ margin: '0 0 6px 0', fontSize: '13px', color: 'var(--text-strong)' }}>
          Hỏi đáp thông minh cùng Noesis
        </h4>
        <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>
          Chọn một gợi ý nhanh hoặc nhập câu hỏi về tài liệu học tập của bạn.
        </p>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' }}>
        {CHIPS.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => onSelect(chip)}
            style={{
              background: 'var(--bg-card)',
              color: 'var(--text)',
              border: '1px solid var(--border)',
              borderRadius: '16px',
              padding: '6px 12px',
              fontSize: '12px',
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'var(--bg-hover)'
              e.currentTarget.style.borderColor = 'var(--accent)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'var(--bg-card)'
              e.currentTarget.style.borderColor = 'var(--border)'
            }}
          >
            {chip}
          </button>
        ))}
      </div>
    </div>
  )
}
