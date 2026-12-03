import React from 'react'
import { FileText, FileType, Presentation, Sparkles, X } from 'lucide-react'
import { useWorkspaceStore } from '../../stores/workspaceStore'

function getTabIcon(ext?: string): React.ReactElement {
  switch (ext) {
    case 'lesson':
      return <Sparkles size={14} style={{ color: '#f59e0b', flexShrink: 0 }} />
    case 'pdf':
      return <FileText size={14} style={{ color: '#ea5252', flexShrink: 0 }} />
    case 'docx':
      return <FileType size={14} style={{ color: '#4a90e2', flexShrink: 0 }} />
    case 'pptx':
      return <Presentation size={14} style={{ color: '#d0693b', flexShrink: 0 }} />
    default:
      return <FileText size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
  }
}

export const TabBar: React.FC = () => {
  const openTabs = useWorkspaceStore((s) => s.openTabs)
  const lessonTitles = useWorkspaceStore((s) => s.lessonTitles)
  const activeFileId = useWorkspaceStore((s) => s.activeFileId)
  const files = useWorkspaceStore((s) => s.files)
  const setActive = useWorkspaceStore((s) => s.setActive)
  const closeTab = useWorkspaceStore((s) => s.closeTab)

  if (openTabs.length === 0) return null

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        height: '35px',
        background: 'var(--bg-sidebar)',
        borderBottom: '1px solid var(--border)',
        overflowX: 'auto',
        overflowY: 'hidden',
        userSelect: 'none',
        flexShrink: 0
      }}
    >
      {openTabs.map((tab) => {
        const isLesson = tab.fileId.startsWith('lesson:')
        const file = isLesson ? undefined : files.find((f) => f.id === tab.fileId)
        const isActive = activeFileId === tab.fileId
        const fileName = isLesson
          ? lessonTitles[tab.fileId] || 'Bài giảng trực quan'
          : file
            ? file.name
            : tab.fileId
        const iconExt = isLesson ? 'lesson' : file?.ext
        const tabTitle = isLesson
          ? `${fileName} (Bài giảng trực quan — Cache tạm)`
          : file?.relPath || fileName

        return (
          <div
            key={tab.fileId}
            role="button"
            tabIndex={0}
            onClick={() => setActive(tab.fileId)}
            onAuxClick={(e) => {
              if (e.button === 1) {
                e.preventDefault()
                closeTab(tab.fileId)
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                setActive(tab.fileId)
              }
            }}
            title={tabTitle}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              height: '100%',
              padding: '0 12px',
              borderRight: '1px solid var(--border)',
              background: isActive ? 'var(--bg)' : 'transparent',
              color: isActive ? 'var(--text-strong)' : 'var(--text-muted)',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: isActive ? 500 : 400,
              minWidth: '120px',
              maxWidth: '220px',
              position: 'relative',
              transition: 'background 0.1s ease'
            }}
            onMouseEnter={(e) => {
              if (!isActive) e.currentTarget.style.background = 'var(--bg-hover)'
            }}
            onMouseLeave={(e) => {
              if (!isActive) e.currentTarget.style.background = 'transparent'
            }}
          >
            {getTabIcon(iconExt)}

            <span
              style={{
                flex: 1,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }}
            >
              {fileName}
            </span>

            <button
              type="button"
              aria-label={`Đóng tab ${fileName}`}
              onClick={(e) => {
                e.stopPropagation()
                closeTab(tab.fileId)
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '18px',
                height: '18px',
                borderRadius: '3px',
                background: 'transparent',
                border: 'none',
                color: 'inherit',
                cursor: 'pointer',
                opacity: isActive ? 0.8 : 0.4,
                padding: 0
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'var(--bg-active)'
                e.currentTarget.style.opacity = '1'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent'
                e.currentTarget.style.opacity = isActive ? '0.8' : '0.4'
              }}
            >
              <X size={12} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
