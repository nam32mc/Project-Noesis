import React from 'react'
import { useUiStore } from '../../stores/uiStore'
import { SettingsPanel } from '../settings/SettingsPanel'

export const Sidebar: React.FC = () => {
  const activity = useUiStore((s) => s.activity)

  return (
    <div
      style={{
        height: '100%',
        background: 'var(--bg-sidebar)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}
    >
      {activity === 'files' && (
        <div style={{ padding: '16px', color: 'var(--text-muted)' }}>
          <h4
            style={{
              margin: '0 0 12px 0',
              fontSize: '11px',
              textTransform: 'uppercase',
              color: 'var(--text-strong)'
            }}
          >
            Tài liệu Workspace
          </h4>
          <p style={{ fontSize: '12px' }}>Chưa mở thư mục làm việc.</p>
        </div>
      )}

      {activity === 'quiz' && (
        <div style={{ padding: '16px', color: 'var(--text-muted)' }}>
          <h4
            style={{
              margin: '0 0 12px 0',
              fontSize: '11px',
              textTransform: 'uppercase',
              color: 'var(--text-strong)'
            }}
          >
            Luyện tập Quiz
          </h4>
          <p style={{ fontSize: '12px' }}>Chức năng đang khởi tạo.</p>
        </div>
      )}

      {activity === 'settings' && <SettingsPanel />}
    </div>
  )
}
