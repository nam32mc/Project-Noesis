import React, { useState } from 'react'
import { Minus, Square, Copy, X } from 'lucide-react'
import { ipc } from '../../lib/ipc'

export const TitleBar: React.FC = () => {
  const [isMaximized, setIsMaximized] = useState(false)

  const handleMinimize = (): void => {
    ipc('win:minimize', undefined).catch(console.error)
  }

  const handleToggleMaximize = async (): Promise<void> => {
    try {
      const state = await ipc('win:toggleMaximize', undefined)
      setIsMaximized(state)
    } catch (err) {
      console.error(err)
    }
  }

  const handleClose = (): void => {
    ipc('win:close', undefined).catch(console.error)
  }

  return (
    <div className="titlebar">
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          fontSize: '12px',
          fontWeight: 600
        }}
      >
        <span style={{ color: 'var(--text-strong)' }}>Noesis</span>
        <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>— AI Study Workspace</span>
      </div>

      <div className="titlebar-actions">
        <button onClick={handleMinimize} title="Thu nhỏ" className="titlebar-btn">
          <Minus size={14} color="var(--text)" />
        </button>

        <button
          onClick={handleToggleMaximize}
          title={isMaximized ? 'Khôi phục' : 'Phóng to'}
          className="titlebar-btn"
        >
          {isMaximized ? (
            <Copy size={12} color="var(--text)" />
          ) : (
            <Square size={12} color="var(--text)" />
          )}
        </button>

        <button onClick={handleClose} title="Đóng" className="titlebar-btn close">
          <X size={14} color="var(--text)" />
        </button>
      </div>
    </div>
  )
}
