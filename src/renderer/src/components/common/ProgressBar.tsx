import React from 'react'

interface ProgressBarProps {
  value: number // 0..1
  label?: string
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ value, label }) => {
  const percent = Math.min(Math.max(Math.round(value * 100), 0), 100)

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '4px' }}>
      {label && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '11px',
            color: 'var(--text-muted)'
          }}
        >
          <span
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              maxWidth: '80%'
            }}
          >
            {label}
          </span>
          <span>{percent}%</span>
        </div>
      )}

      <div
        style={{
          width: '100%',
          height: '4px',
          backgroundColor: 'var(--bg-active)',
          borderRadius: '2px',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            width: `${percent}%`,
            height: '100%',
            backgroundColor: 'var(--accent)',
            borderRadius: '2px',
            transition: 'width 0.2s ease-in-out'
          }}
        />
      </div>
    </div>
  )
}
