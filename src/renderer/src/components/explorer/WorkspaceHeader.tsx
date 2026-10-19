import React from 'react'
import { RefreshCw, Database, FolderSync } from 'lucide-react'
import { useWorkspaceStore } from '../../stores/workspaceStore'

export const WorkspaceHeader: React.FC = () => {
  const workspace = useWorkspaceStore((s) => s.workspace)
  const reload = useWorkspaceStore((s) => s.reload)
  const openFolder = useWorkspaceStore((s) => s.openFolder)
  const isLoading = useWorkspaceStore((s) => s.isLoading)

  if (!workspace) return null

  return (
    <div
      style={{
        padding: '10px 12px',
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px'
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px'
        }}
      >
        <span
          title={workspace.rootPath}
          style={{
            fontWeight: 600,
            fontSize: '12px',
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            color: 'var(--text-strong)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}
        >
          {workspace.name}
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <button
            type="button"
            title="Làm mới thư mục"
            onClick={() => reload()}
            disabled={isLoading}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: isLoading ? 'default' : 'pointer',
              color: 'var(--text-muted)',
              padding: '4px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: isLoading ? 0.6 : 1
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--text-strong)')}
            onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
          >
            <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
          </button>

          <button
            type="button"
            title="Đổi thư mục làm việc"
            onClick={() => openFolder()}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--text-muted)',
              padding: '4px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--text-strong)')}
            onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
          >
            <FolderSync size={14} />
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <button
          type="button"
          disabled
          title="Tính năng Index tài liệu (Tuần 4)"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            background: 'var(--bg-card)',
            color: 'var(--text-muted)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)',
            padding: '3px 8px',
            fontSize: '11px',
            cursor: 'not-allowed',
            opacity: 0.6
          }}
        >
          <Database size={12} />
          <span>Index</span>
        </button>
      </div>
    </div>
  )
}
