import React from 'react'
import { X, FileText, Presentation, FileCode } from 'lucide-react'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { IndexedFile } from '../../types'

export const TabBar: React.FC = () => {
  const openTabs = useWorkspaceStore((state) => state.openTabs)
  const activeFile = useWorkspaceStore((state) => state.activeFile)
  const setActiveFile = useWorkspaceStore((state) => state.setActiveFile)
  const closeTab = useWorkspaceStore((state) => state.closeTab)

  if (openTabs.length === 0) {
    return null
  }

  const getFileIcon = (fileType: string) => {
    switch (fileType) {
      case 'pdf':
        return <FileText size={14} color="#f87171" />
      case 'pptx':
        return <Presentation size={14} color="#fbbf24" />
      case 'docx':
        return <FileCode size={14} color="#60a5fa" />
      case 'image':
        return <FileCode size={14} color="#34d399" />
      case 'code':
      case 'markdown':
      case 'json':
        return <FileCode size={14} color="#38bdf8" />
      default:
        return <FileText size={14} color="#94a3b8" />
    }
  }

  const handleTabClick = (file: IndexedFile) => {
    setActiveFile(file)
  }

  const handleClose = (e: React.MouseEvent, fileId: string) => {
    e.stopPropagation()
    closeTab(fileId)
  }

  const handleAuxClick = (e: React.MouseEvent, fileId: string) => {
    // Middle click closes tab
    if (e.button === 1) {
      e.preventDefault()
      closeTab(fileId)
    }
  }

  return (
    <div className="vsc-editor-tabs-bar" role="tablist">
      {openTabs.map((file) => {
        const isActive = activeFile?.id === file.id || activeFile?.file_path === file.file_path
        return (
          <div
            key={file.id}
            role="tab"
            aria-selected={isActive}
            className={`vsc-tab ${isActive ? 'active' : ''}`}
            onClick={() => handleTabClick(file)}
            onAuxClick={(e) => handleAuxClick(e, file.id)}
            title={file.file_path}
          >
            {getFileIcon(file.file_type)}
            <span className="tab-title">{file.filename}</span>
            <span
              className="tab-close"
              title="Đóng tab (Ctrl+W)"
              onClick={(e) => handleClose(e, file.id)}
            >
              <X size={12} />
            </span>
          </div>
        )
      })}
    </div>
  )
}
