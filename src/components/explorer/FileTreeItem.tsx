import React, { useState, useEffect } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FileText,
  Presentation,
  FileCode,
  Image as ImageIcon,
  File,
  Settings,
  Package,
  Boxes,
  Wrench,
  FolderCode,
  GitBranch,
  Sliders,
  Sparkles,
  Info,
  ShieldAlert
} from 'lucide-react'
import { FileNode, IndexedFile } from '../../types'

interface FileTreeItemProps {
  node: FileNode
  level: number
  activeFilePath?: string
  onOpenFile: (file: IndexedFile) => void
  allIndexedFiles: IndexedFile[]
  collapseTrigger?: number
}

export const FileTreeItem: React.FC<FileTreeItemProps> = ({
  node,
  level,
  activeFilePath,
  onOpenFile,
  allIndexedFiles,
  collapseTrigger = 0
}) => {
  // Top 1 level open by default
  const [isOpen, setIsOpen] = useState<boolean>(level < 1)

  // When collapse all is triggered, close folder
  useEffect(() => {
    if (collapseTrigger > 0) {
      setIsOpen(false)
    }
  }, [collapseTrigger])

  const ext = node.name.split('.').pop()?.toLowerCase() || ''

  // Custom VS Code Material Icons per screenshot
  const getFolderIcon = (dirName: string, opened: boolean) => {
    const d = dirName.toLowerCase()
    if (d === '.vscode') {
      return <Settings size={14} color="#007acc" style={{ marginRight: 6 }} />
    }
    if (['build', 'dist', 'out'].includes(d)) {
      return <Package size={14} color="#fb7185" style={{ marginRight: 6 }} />
    }
    if (d === 'node_modules') {
      return <Boxes size={14} color="#4ade80" style={{ marginRight: 6 }} />
    }
    if (d === 'resources') {
      return <Folder size={14} color="#fbbf24" style={{ marginRight: 6 }} />
    }
    if (d === 'scripts') {
      return <Wrench size={14} color="#38bdf8" style={{ marginRight: 6 }} />
    }
    if (d === 'sidecar') {
      return <FolderCode size={14} color="#c084fc" style={{ marginRight: 6 }} />
    }
    if (d === 'src') {
      return (
        <span
          style={{
            color: '#4ade80',
            fontWeight: 'bold',
            fontSize: '11px',
            marginRight: 6,
            display: 'inline-flex',
            alignItems: 'center'
          }}
        >
          &lt;/&gt;
        </span>
      )
    }
    return opened ? (
      <FolderOpen size={14} color="#93c5fd" style={{ marginRight: 6 }} />
    ) : (
      <Folder size={14} color="#60a5fa" style={{ marginRight: 6 }} />
    )
  }

  const getFileIcon = (fileName: string, fileType?: string) => {
    const f = fileName.toLowerCase()

    if (f === '.gitignore' || f === '.gitattributes') {
      return <GitBranch size={14} color="#f97316" style={{ marginRight: 6 }} />
    }
    if (f === '.editorconfig') {
      return <Sliders size={14} color="#94a3b8" style={{ marginRight: 6 }} />
    }
    if (f.startsWith('.prettier')) {
      return <Sparkles size={14} color="#ec4899" style={{ marginRight: 6 }} />
    }
    if (f === 'readme.md') {
      return <Info size={14} color="#38bdf8" style={{ marginRight: 6 }} />
    }
    if (f === 'gemini.md') {
      return <Sparkles size={14} color="#60a5fa" style={{ marginRight: 6 }} />
    }
    if (f.startsWith('package') && f.endsWith('.json')) {
      return <Package size={14} color="#22c55e" style={{ marginRight: 6 }} />
    }
    if (f.startsWith('eslint')) {
      return <ShieldAlert size={14} color="#8b5cf6" style={{ marginRight: 6 }} />
    }
    if (f.startsWith('tsconfig') && f.endsWith('.json')) {
      return (
        <span
          style={{
            background: '#3178c6',
            color: '#ffffff',
            fontSize: '8px',
            fontWeight: 800,
            padding: '1px 3px',
            borderRadius: '2px',
            marginRight: 6,
            lineHeight: '10px'
          }}
        >
          TS
        </span>
      )
    }
    if (f.endsWith('.yml') || f.endsWith('.yaml')) {
      return <FileCode size={14} color="#ef4444" style={{ marginRight: 6 }} />
    }
    if (ext === 'ts') {
      return (
        <span
          style={{
            background: '#3178c6',
            color: '#ffffff',
            fontSize: '8px',
            fontWeight: 800,
            padding: '1px 3px',
            borderRadius: '2px',
            marginRight: 6,
            lineHeight: '10px'
          }}
        >
          TS
        </span>
      )
    }
    if (ext === 'tsx') {
      return (
        <span
          style={{
            background: '#0284c7',
            color: '#ffffff',
            fontSize: '8px',
            fontWeight: 800,
            padding: '1px 3px',
            borderRadius: '2px',
            marginRight: 6,
            lineHeight: '10px'
          }}
        >
          TSX
        </span>
      )
    }
    if (ext === 'js' || ext === 'mjs') {
      return (
        <span
          style={{
            background: '#facc15',
            color: '#000000',
            fontSize: '8px',
            fontWeight: 800,
            padding: '1px 3px',
            borderRadius: '2px',
            marginRight: 6,
            lineHeight: '10px'
          }}
        >
          JS
        </span>
      )
    }
    if (ext === 'jsx') {
      return (
        <span
          style={{
            background: '#facc15',
            color: '#000000',
            fontSize: '8px',
            fontWeight: 800,
            padding: '1px 3px',
            borderRadius: '2px',
            marginRight: 6,
            lineHeight: '10px'
          }}
        >
          JSX
        </span>
      )
    }
    if (ext === 'md' || ext === 'markdown') {
      return (
        <span
          style={{
            color: '#38bdf8',
            fontSize: '10px',
            fontWeight: 800,
            marginRight: 6,
            letterSpacing: '-0.5px'
          }}
        >
          M↓
        </span>
      )
    }
    if (fileType === 'pdf' || ext === 'pdf') {
      return <FileText size={14} color="#ef4444" style={{ marginRight: 6 }} />
    }
    if (fileType === 'pptx' || ext === 'pptx' || ext === 'ppt') {
      return <Presentation size={14} color="#f59e0b" style={{ marginRight: 6 }} />
    }
    if (fileType === 'docx' || ext === 'docx' || ext === 'doc') {
      return <FileText size={14} color="#3b82f6" style={{ marginRight: 6 }} />
    }
    if (fileType === 'image' || ['png', 'jpg', 'jpeg', 'svg', 'webp', 'ico'].includes(ext)) {
      return <ImageIcon size={14} color="#34d399" style={{ marginRight: 6 }} />
    }
    if (ext === 'json') {
      return <FileCode size={14} color="#f59e0b" style={{ marginRight: 6 }} />
    }
    if (
      fileType === 'code' ||
      ['py', 'html', 'css', 'scss', 'cpp', 'c', 'java', 'sql'].includes(ext)
    ) {
      return <FileCode size={14} color="#c084fc" style={{ marginRight: 6 }} />
    }
    return <File size={14} color="#94a3b8" style={{ marginRight: 6 }} />
  }

  if (node.kind === 'directory') {
    return (
      <div className="tree-node-group">
        <div
          className="tree-item-row folder-row"
          onClick={() => setIsOpen(!isOpen)}
          title={node.path}
        >
          <span className="tree-chevron">
            {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </span>
          <span className="tree-icon">{getFolderIcon(node.name, isOpen)}</span>
          <span className="tree-file-name" style={{ color: '#e2e8f0', fontWeight: 500 }}>
            {node.name}
          </span>
        </div>

        {isOpen && node.children && node.children.length > 0 && (
          <div className="tree-children-container">
            {node.children.map((child) => (
              <FileTreeItem
                key={child.id || child.path}
                node={child}
                level={level + 1}
                activeFilePath={activeFilePath}
                onOpenFile={onOpenFile}
                allIndexedFiles={allIndexedFiles}
                collapseTrigger={collapseTrigger}
              />
            ))}
          </div>
        )}
      </div>
    )
  }

  // File row: ALL files are clickable and openable 1:1 like VS Code
  const normalize = (p?: string) => (p || '').replace(/\\/g, '/').toLowerCase()
  const currentPathNorm = normalize(node.path)
  const activePathNorm = normalize(activeFilePath)

  const isActive =
    activeFilePath &&
    (activePathNorm === currentPathNorm || activePathNorm.endsWith(`/${node.name.toLowerCase()}`))

  const handleClick = () => {
    const matched = allIndexedFiles.find((f) => normalize(f.file_path) === currentPathNorm)

    if (matched) {
      onOpenFile(matched)
    } else {
      const fallbackIndexed: IndexedFile = {
        id: node.id || node.path,
        workspace_id: 'ws_active',
        filename: node.name,
        file_type: (node.fileType as any) || 'other',
        file_path: node.path,
        size: node.size,
        total_pages: 1,
        chunk_count: 0
      }
      onOpenFile(fallbackIndexed)
    }
  }

  return (
    <div
      className={`tree-item-row ${isActive ? 'active' : ''}`}
      onClick={handleClick}
      title={node.path}
    >
      <span className="tree-chevron" style={{ visibility: 'hidden' }}>
        <ChevronRight size={14} />
      </span>
      <span className="tree-icon">{getFileIcon(node.name, node.fileType)}</span>
      <span className="tree-file-name">{node.name}</span>
    </div>
  )
}
