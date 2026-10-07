import React from 'react'

interface ProgressBarProps {
  progress: number // 0 to 100
  label?: string
  color?: string
  height?: number
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ 
  progress, 
  label, 
  color = '#8b5cf6', 
  height = 4 
}) => {
  const safeProgress = Math.max(0, Math.min(100, progress))

  return (
    <div style={{ width: '100%' }}>
      {label && (
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <span style={{ fontSize: '0.72rem', color: 'var(--vsc-text-muted)' }}>{label}</span>
          <span style={{ fontSize: '0.72rem', color: 'var(--vsc-text-bright)' }}>{Math.round(safeProgress)}%</span>
        </div>
      )}
      <div 
        style={{ 
          width: '100%', 
          height: `${height}px`, 
          backgroundColor: 'rgba(255,255,255,0.1)',
          borderRadius: `${height / 2}px`,
          overflow: 'hidden'
        }}
      >
        <div 
          style={{ 
            width: `${safeProgress}%`, 
            height: '100%', 
            backgroundColor: color,
            transition: 'width 0.3s ease-out'
          }} 
        />
      </div>
    </div>
  )
}
