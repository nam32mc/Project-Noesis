import React, { useMemo } from 'react'
import { FolderOpen, Loader2 } from 'lucide-react'
import { useWorkspaceStore } from '../../stores/workspaceStore'
import { buildTree } from '../../lib/format'
import { WorkspaceHeader } from './WorkspaceHeader'
import { FileTreeItem } from './FileTreeItem'

export const FileExplorer: React.FC = () => {
  const workspace = useWorkspaceStore((s) => s.workspace)
  const files = useWorkspaceStore((s) => s.files)
  const isLoading = useWorkspaceStore((s) => s.isLoading)
  const openFolder = useWorkspaceStore((s) => s.openFolder)

  const tree = useMemo(() => buildTree(files), [files])

  if (!workspace) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          padding: '24px 16px',
          textAlign: 'center',
          gap: '16px'
        }}
      >
        <div
          style={{
            width: '48px',
            height: '48px',
            borderRadius: '50%',
            background: 'var(--bg-card)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-muted)'
          }}
        >
          <FolderOpen size={24} />
        </div>

        <div>
          <h4 style={{ margin: '0 0 6px 0', fontSize: '13px', color: 'var(--text-strong)' }}>
            Chưa mở thư mục nào
          </h4>
          <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)', lineHeight: '1.4' }}>
            Mở thư mục chứa tài liệu học tập (.pdf, .docx, .pptx) để bắt đầu.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openFolder()}
          disabled={isLoading}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            background: 'var(--accent)',
            color: '#ffffff',
            border: 'none',
            borderRadius: 'var(--radius)',
            padding: '8px 14px',
            fontSize: '12px',
            fontWeight: 500,
            cursor: isLoading ? 'default' : 'pointer',
            transition: 'background 0.15s ease'
          }}
          onMouseEnter={(e) => {
            if (!isLoading) e.currentTarget.style.background = 'var(--accent-hover)'
          }}
          onMouseLeave={(e) => {
            if (!isLoading) e.currentTarget.style.background = 'var(--accent)'
          }}
        >
          {isLoading ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              <span>Đang quét...</span>
            </>
          ) : (
            <>
              <FolderOpen size={15} />
              <span>Mở thư mục môn học</span>
            </>
          )}
        </button>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <WorkspaceHeader />

      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          padding: '8px 0'
        }}
      >
        {isLoading && files.length === 0 ? (
          <div
            style={{
              padding: '24px 16px',
              textAlign: 'center',
              color: 'var(--text-muted)',
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px'
            }}
          >
            <Loader2 size={16} className="animate-spin" />
            <span>Đang quét file...</span>
          </div>
        ) : files.length === 0 ? (
          <div
            style={{
              padding: '24px 16px',
              textAlign: 'center',
              color: 'var(--text-muted)',
              fontSize: '12px',
              lineHeight: '1.5'
            }}
          >
            Thư mục không có tài liệu hợp lệ (.pdf, .docx, .pptx)
          </div>
        ) : (
          tree.map((node) => <FileTreeItem key={node.id} node={node} depth={0} />)
        )}
      </div>
    </div>
  )
}
