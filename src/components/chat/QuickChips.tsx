import React from 'react'

interface QuickChipsProps {
  onSelect: (text: string) => void
}

export const QuickChips: React.FC<QuickChipsProps> = ({ onSelect }) => {
  const suggestions = [
    "Tóm tắt các ý chính trong tài liệu này",
    "Giải thích cho tôi các khái niệm khó hiểu",
    "Tìm các công thức quan trọng",
    "Tạo đề cương ôn tập nhanh"
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px' }}>
      <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>Gợi ý nhanh:</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {suggestions.map((text, idx) => (
          <button
            key={idx}
            onClick={() => onSelect(text)}
            style={{
              padding: '6px 12px',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: '16px',
              color: '#e2e8f0',
              fontSize: '0.75rem',
              cursor: 'pointer',
              transition: 'all 0.2s'
            }}
            onMouseOver={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.1)')}
            onMouseOut={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)')}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}
