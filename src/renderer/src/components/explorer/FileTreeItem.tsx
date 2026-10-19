import React, { useState } from 'react'
import {
  FileText,
  FileType,
  Presentation,
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown
} from 'lucide-react'
import type { FileTreeNode } from '../../lib/format'
import { useWorkspaceStore } from '../../stores/workspaceStore'
import type { FileStatus } from '@shared/types'

interface FileTreeItemProps {
  node: FileTreeNode
  depth?: number
}

function getStatusBadge(status: FileStatus, errorMsg: string | null): React.ReactElement {
  let color = 'var(--text-muted)'
  let label = 'Chưa index'

  switch (status) {
    case 'indexed':
      color = 'var(--success)'
      label = 'Đã lập chỉ mục'
      break
    case 'indexing':
      color = 'var(--accent)'
      label = 'Đang lập chỉ mục'
      break
    case 'error':
      color = 'var(--danger)'
      label = errorMsg || 'Lỗi xử lý file'
      break
    case 'needs_ocr':
      color = 'var(--warning)'
      label = 'Cần OCR (chỉ có scan ảnh)'
      break
    case 'pending':
    default:
      color = '#777777'
      label = 'Chờ xử lý'
      break
  }

  return (
    <span
      title={label}
      style={{
        width: '6px',
        height: '6px',
        borderRadius: '50%',
        backgroundColor: color,
        flexShrink: 0,
        marginLeft: 'auto'
      }}
    />
  )
}

function getFileIcon(ext?: string): React.ReactElement {
  switch (ext) {
    case 'pdf':
      return <FileText size={15} style={{ color: '#ea5252', flexShrink: 0 }} />
    case 'docx':
      return <FileType size={15} style={{ color: '#4a90e2', flexShrink: 0 }} />
    case 'pptx':
      return <Presentation size={15} style={{ color: '#d0693b', flexShrink: 0 }} />
    default:
      return <FileText size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
  }
}

export const FileTreeItem: React.FC<FileTreeItemProps> = ({ node, depth = 0 }) => {
  // Mặc định mở thư mục cấp 1 (depth === 0)
  const [isOpen, setIsOpen] = useState(depth === 0)
  const activeFileId = useWorkspaceStore((s) => s.activeFileId)
  const openFile = useWorkspaceStore((s) => s.openFile)

  const paddingLeft = `${depth * 14 + 10}px`

  if (node.isFolder) {
    return (
      <div>
        <div
          role="button"
          tabIndex={0}
          onClick={() => setIsOpen(!isOpen)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              setIsOpen(!isOpen)
            }
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: `4px 8px 4px ${paddingLeft}`,
            cursor: 'pointer',
            userSelect: 'none',
            fontSize: '12px',
            color: 'var(--text)',
            borderRadius: '4px',
            transition: 'background 0.1s ease'
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--bg-hover)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          {isOpen ? (
            <ChevronDown size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          ) : (
            <ChevronRight size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          )}

          {isOpen ? (
            <FolderOpen size={15} style={{ color: '#dcb67a', flexShrink: 0 }} />
          ) : (
            <Folder size={15} style={{ color: '#dcb67a', flexShrink: 0 }} />
          )}

          <span
            style={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}
          >
            {node.name}
          </span>
        </div>

        {isOpen && (
          <div>
            {node.children.map((child) => (
              <FileTreeItem key={child.id} node={child} depth={depth + 1} />
            ))}
          </div>
        )}
      </div>
    )
  }

  const file = node.file
  const isActive = file && activeFileId === file.id

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => {
        if (file) openFile(file.id)
      }}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && file) {
          openFile(file.id)
        }
      }}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        padding: `4px 10px 4px ${paddingLeft}`,
        cursor: 'pointer',
        userSelect: 'none',
        fontSize: '12px',
        background: isActive ? 'var(--bg-active)' : 'transparent',
        color: isActive ? 'var(--text-strong)' : 'var(--text)',
        fontWeight: isActive ? 500 : 400,
        borderRadius: '4px',
        margin: '1px 4px',
        transition: 'background 0.1s ease'
      }}
      onMouseEnter={(e) => {
        if (!isActive) e.currentTarget.style.background = 'var(--bg-hover)'
      }}
      onMouseLeave={(e) => {
        if (!isActive) e.currentTarget.style.background = 'transparent'
      }}
    >
      <div style={{ width: '14px', flexShrink: 0 }} />
      {getFileIcon(file?.ext)}
      <span
        title={node.name}
        style={{
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          marginRight: '6px'
        }}
      >
        {node.name}
      </span>
      {file && getStatusBadge(file.status, file.errorMsg)}
    </div>
  )
}
