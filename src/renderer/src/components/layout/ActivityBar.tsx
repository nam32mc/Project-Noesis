import React from 'react'
import { Files, ListChecks, Settings } from 'lucide-react'
import { useUiStore, ActivityType } from '../../stores/uiStore'

export const ActivityBar: React.FC = () => {
  const { activity, sidebarVisible, setActivity } = useUiStore()

  const items: { id: ActivityType; label: string; icon: React.FC<{ size: number }> }[] = [
    { id: 'files', label: 'Tài liệu & Thư mục', icon: Files },
    { id: 'quiz', label: 'Luyện tập Trắc nghiệm', icon: ListChecks },
    { id: 'settings', label: 'Cài đặt AI & Hệ thống', icon: Settings }
  ]

  return (
    <div
      style={{
        width: '48px',
        background: 'var(--bg-activity)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        paddingTop: '8px',
        borderRight: '1px solid var(--border)'
      }}
    >
      {items.map((it) => {
        const Icon = it.icon
        const isSelected = activity === it.id && sidebarVisible

        return (
          <button
            key={it.id}
            title={it.label}
            onClick={() => setActivity(it.id)}
            style={{
              width: '48px',
              height: '48px',
              background: 'transparent',
              border: 'none',
              borderLeft: isSelected ? '2px solid var(--accent)' : '2px solid transparent',
              color: isSelected ? 'var(--text-strong)' : 'var(--text-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'color 0.15s ease'
            }}
            onMouseEnter={(e) => {
              if (!isSelected) e.currentTarget.style.color = 'var(--text)'
            }}
            onMouseLeave={(e) => {
              if (!isSelected) e.currentTarget.style.color = 'var(--text-muted)'
            }}
          >
            <Icon size={22} />
          </button>
        )
      })}
    </div>
  )
}
