import React, { useState } from 'react'
import { RefreshCw, Database, FolderSync, Square, RotateCw, ChevronDown } from 'lucide-react'
import { useWorkspaceStore } from '../../stores/workspaceStore'
import { ProgressBar } from '../common/ProgressBar'

export const WorkspaceHeader: React.FC = () => {
  const workspace = useWorkspaceStore((s) => s.workspace)
  const reload = useWorkspaceStore((s) => s.reload)
  const openFolder = useWorkspaceStore((s) => s.openFolder)
  const isLoading = useWorkspaceStore((s) => s.isLoading)
  const isIndexing = useWorkspaceStore((s) => s.isIndexing)
  const indexProgress = useWorkspaceStore((s) => s.indexProgress)
  const startIndexing = useWorkspaceStore((s) => s.startIndexing)
  const cancelIndexing = useWorkspaceStore((s) => s.cancelIndexing)

  const [menuOpen, setMenuOpen] = useState(false)

  if (!workspace) return null

  // Tính tiến trình
  let progressValue = 0
  if (indexProgress && indexProgress.filesTotal > 0) {
    progressValue = indexProgress.filesDone / indexProgress.filesTotal
  }

  return (
    <div
      style={{
        padding: '10px 12px',
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        position: 'relative'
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
            disabled={isLoading || isIndexing}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: isLoading || isIndexing ? 'default' : 'pointer',
              color: 'var(--text-muted)',
              padding: '4px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: isLoading || isIndexing ? 0.6 : 1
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
            disabled={isIndexing}
            style={{
              background: 'transparent',
              border: 'none',
              cursor: isIndexing ? 'default' : 'pointer',
              color: 'var(--text-muted)',
              padding: '4px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: isIndexing ? 0.5 : 1
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--text-strong)')}
            onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
          >
            <FolderSync size={14} />
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        {isIndexing ? (
          <button
            type="button"
            title="Hủy quá trình lập chỉ mục"
            onClick={() => cancelIndexing()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(241, 76, 76, 0.15)',
              color: 'var(--danger)',
              border: '1px solid var(--danger)',
              borderRadius: 'var(--radius)',
              padding: '4px 10px',
              fontSize: '11px',
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 0.15s ease'
            }}
          >
            <Square size={11} fill="currentColor" />
            <span>Hủy Index</span>
          </button>
        ) : (
          <div style={{ display: 'inline-flex', alignItems: 'center', position: 'relative' }}>
            <button
              type="button"
              title="Lập chỉ mục các tệp mới/thay đổi"
              onClick={() => startIndexing(false)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: 'var(--bg-card)',
                color: 'var(--text-strong)',
                border: '1px solid var(--border)',
                borderTopLeftRadius: 'var(--radius)',
                borderBottomLeftRadius: 'var(--radius)',
                padding: '4px 8px',
                fontSize: '11px',
                fontWeight: 500,
                cursor: 'pointer',
                transition: 'background 0.15s ease'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-active)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'var(--bg-card)')}
            >
              <Database size={12} style={{ color: 'var(--accent)' }} />
              <span>Index</span>
            </button>

            <button
              type="button"
              title="Tùy chọn lập chỉ mục"
              onClick={() => setMenuOpen(!menuOpen)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                background: 'var(--bg-card)',
                color: 'var(--text-muted)',
                border: '1px solid var(--border)',
                borderLeft: 'none',
                borderTopRightRadius: 'var(--radius)',
                borderBottomRightRadius: 'var(--radius)',
                padding: '4px 4px',
                fontSize: '11px',
                cursor: 'pointer'
              }}
            >
              <ChevronDown size={11} />
            </button>

            {menuOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  marginTop: '4px',
                  background: 'var(--bg-sidebar)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                  zIndex: 100,
                  minWidth: '150px',
                  padding: '4px'
                }}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setMenuOpen(false)
                    void startIndexing(true)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setMenuOpen(false)
                      void startIndexing(true)
                    }
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 8px',
                    fontSize: '11px',
                    color: 'var(--text)',
                    cursor: 'pointer',
                    borderRadius: '3px'
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <RotateCw size={12} />
                  <span>Index lại tất cả (Force)</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {isIndexing && indexProgress && (
        <div style={{ marginTop: '2px' }}>
          <ProgressBar
            value={progressValue}
            label={
              indexProgress.fileName
                ? `${indexProgress.fileName} (${indexProgress.filesDone}/${indexProgress.filesTotal})`
                : `${indexProgress.message}`
            }
          />
          <div
            style={{
              fontSize: '10.5px',
              color: 'var(--text-muted)',
              marginTop: '4px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}
          >
            {indexProgress.message}
            {indexProgress.chunksTotal > 0 &&
              ` • ${indexProgress.chunksDone}/${indexProgress.chunksTotal} chunks`}
          </div>
        </div>
      )}
    </div>
  )
}
