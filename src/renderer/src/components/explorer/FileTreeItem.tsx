import React, { useState } from 'react'
import {
  FileText,
  FileType,
  Presentation,
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  Bug
} from 'lucide-react'
import type { FileTreeNode } from '../../lib/format'
import { useWorkspaceStore } from '../../stores/workspaceStore'
import { ipc } from '../../lib/ipc'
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

  const handleDebugParse = async (e: React.MouseEvent): Promise<void> => {
    e.stopPropagation()
    if (!file) return
    try {
      const res = await ipc('debug:parseFile', { fileId: file.id })
      const sampleText = res.sample
        .map(
          (s, i) =>
            `[${i + 1}] ${s.label} (${s.chars} ký tự) [${s.heading || 'Không tiêu đề'}]:\n"${s.preview}..."`
        )
        .join('\n\n')

      const msg = `Tệp: ${file.name}\n- Số block đã parse: ${res.blocks}\n- Số chunk: ${res.chunks}\n- Trang trống (nghi scan): ${res.emptyPages.length > 0 ? res.emptyPages.join(', ') : 'Không có'}\n\n--- 5 CHUNK ĐẦU TIÊN ---\n${sampleText}`
      alert(msg)
    } catch (err) {
      alert(`Lỗi debug parse: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => {
        if (file) openFile(file.id)
      }}
      onContextMenu={(e) => {
        if (import.meta.env.DEV && file) {
          e.preventDefault()
          void handleDebugParse(e)
        }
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

      {import.meta.env.DEV && file && (
        <button
          type="button"
          title="🐞 Parse thử (chỉ DEV)"
          onClick={(e) => void handleDebugParse(e)}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            padding: '2px',
            borderRadius: '3px',
            display: 'flex',
            alignItems: 'center',
            marginLeft: 'auto',
            marginRight: '4px',
            opacity: 0.6
          }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.6')}
        >
          <Bug size={13} />
        </button>
      )}

      {file && getStatusBadge(file.status, file.errorMsg)}
    </div>
  )
}
