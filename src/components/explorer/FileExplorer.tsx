import React, { useState, useMemo } from 'react'
import {
  ChevronDown,
  ChevronRight,
  FolderOpen,
  FolderPlus,
  FilePlus,
  RefreshCw,
  ChevronsDownUp,
  X,
  Search,
  FileText,
  Presentation,
  Image as ImageIcon,
  File,
  Sparkles,
  Info,
  Database
} from 'lucide-react'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { FileNode, IndexedFile } from '../../types'
import { FileTreeItem } from './FileTreeItem'
import { ProgressBar } from '../common/ProgressBar'

export const FileExplorer: React.FC = () => {
  const currentWorkspace = useWorkspaceStore((state) => state.currentWorkspace)
  const files = useWorkspaceStore((state) => state.files)
  const fileTree = useWorkspaceStore((state) => state.fileTree)
  const activeFile = useWorkspaceStore((state) => state.activeFile)
  const openTabs = useWorkspaceStore((state) => state.openTabs)

  const setCurrentWorkspace = useWorkspaceStore((state) => state.setCurrentWorkspace)
  const setFiles = useWorkspaceStore((state) => state.setFiles)
  const setFileTree = useWorkspaceStore((state) => state.setFileTree)
  const openFile = useWorkspaceStore((state) => state.openFile)
  const closeTab = useWorkspaceStore((state) => state.closeTab)
  const setActiveFile = useWorkspaceStore((state) => state.setActiveFile)

  // Accordion sections
  const [isOpenEditorsExpanded, setIsOpenEditorsExpanded] = useState<boolean>(true)
  const [isWorkspaceExpanded, setIsWorkspaceExpanded] = useState<boolean>(true)
  const [isOutlineExpanded, setIsOutlineExpanded] = useState<boolean>(false)
  const [isTimelineExpanded, setIsTimelineExpanded] = useState<boolean>(false)

  // Actions state
  const [collapseTrigger, setCollapseTrigger] = useState<number>(0)
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false)
  const [searchQuery, setSearchQuery] = useState<string>('')
  
  // Indexing state
  const [isIndexing, setIsIndexing] = useState<boolean>(false)
  const [indexProgress, setIndexProgress] = useState<number>(0)
  const [indexTotal, setIndexTotal] = useState<number>(0)
  const [indexLabel, setIndexLabel] = useState<string>('')

  // Inline creation states
  const [creatingType, setCreatingType] = useState<'file' | 'folder' | null>(null)
  const [newItemName, setNewItemName] = useState<string>('')

  const displayedTree = useMemo(() => {
    if (!fileTree) return null
    if (!searchQuery.trim()) return fileTree

    const filterNode = (node: FileNode, q: string): FileNode | null => {
      const lower = q.toLowerCase()
      if (node.kind === 'file') {
        return node.name.toLowerCase().includes(lower) ? node : null
      }
      if (!node.children) return null
      const matched = node.children
        .map((child) => filterNode(child, q))
        .filter((c): c is FileNode => c !== null)
      if (matched.length > 0 || node.name.toLowerCase().includes(lower)) {
        return { ...node, children: matched }
      }
      return null
    }

    return filterNode(fileTree, searchQuery.trim())
  }, [fileTree, searchQuery])

  const handleIndexAll = async (): Promise<void> => {
    if (!files || files.length === 0 || !window.electronAPI?.indexFile) return
    setIsIndexing(true)
    setIndexTotal(files.length)
    let count = 0
    
    for (const f of files) {
      if (f.file_type !== 'pdf' && f.file_type !== 'docx' && f.file_type !== 'pptx') {
        count++
        setIndexProgress(count)
        continue
      }
      setIndexLabel(`Đang xử lý: ${f.filename}...`)
      try {
        await window.electronAPI.indexFile(f.id)
      } catch (err) {
        console.error(`[FileExplorer] Failed to index ${f.filename}:`, err)
      }
      count++
      setIndexProgress(count)
    }
    
    setIndexLabel('Đã Index xong toàn bộ workspace!')
    setTimeout(() => {
      setIsIndexing(false)
      setIndexProgress(0)
      setIndexLabel('')
    }, 2000)
  }

  const handleOpenFolder = async (): Promise<void> => {
    try {
      if (window.electronAPI?.openWorkspaceAndScan) {
        const res = await window.electronAPI.openWorkspaceAndScan()
        if (res) {
          openTabs.forEach((t) => closeTab(t.id))
          setCurrentWorkspace(res.workspace)
          setFiles(res.files)
          if (res.tree) {
            setFileTree(res.tree)
          }
        }
      } else if (typeof (window as any).showDirectoryPicker === 'function') {
        await openViaDirectoryPicker()
      } else {
        triggerBrowserFolderPicker()
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return
      console.error('[FileExplorer] Error opening folder:', err)
    }
  }

  const openViaDirectoryPicker = async () => {
    try {
      const dirHandle = await (window as any).showDirectoryPicker()
      if (!(window as any).__browserFiles) {
        ;(window as any).__browserFiles = new Map<string, File>()
      }

      const allIndexedFiles: IndexedFile[] = []

      async function buildBrowserTree(handle: any, currentPath: string): Promise<FileNode> {
        const children: FileNode[] = []

        for await (const entry of handle.values()) {
          if (entry.name.startsWith('~$') || entry.name === '.git') {
            continue
          }

          const entryPath = `${currentPath}/${entry.name}`

          if (entry.kind === 'directory') {
            const subDir = await buildBrowserTree(entry, entryPath)
            children.push(subDir)
          } else if (entry.kind === 'file') {
            const file = await entry.getFile()
            const ext = entry.name.split('.').pop()?.toLowerCase() || ''

            let fileType: FileNode['fileType'] = 'other'
            if (ext === 'pdf' || ext === 'pptx' || ext === 'docx') {
              fileType = ext as 'pdf' | 'pptx' | 'docx'
              allIndexedFiles.push({
                id: entryPath,
                workspace_id: 'ws_browser',
                filename: entry.name,
                file_type: fileType,
                file_path: entryPath,
                total_pages: 1,
                chunk_count: 0
              })
            } else if (['md', 'markdown'].includes(ext)) {
              fileType = 'markdown'
            } else if (['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'ico'].includes(ext)) {
              fileType = 'image'
            } else if (ext === 'json') {
              fileType = 'json'
            } else if (['txt', 'log', 'csv', 'tsv', 'env', 'ini'].includes(ext)) {
              fileType = 'text'
            } else if (
              [
                'js',
                'ts',
                'tsx',
                'jsx',
                'py',
                'html',
                'css',
                'scss',
                'cpp',
                'c',
                'java',
                'sql',
                'sh'
              ].includes(ext)
            ) {
              fileType = 'code'
            }

            ;(window as any).__browserFiles.set(entry.name, file)
            ;(window as any).__browserFiles.set(entryPath, file)

            children.push({
              id: entryPath,
              name: entry.name,
              path: entryPath,
              kind: 'file',
              fileType,
              size: file.size,
              extension: ext
            })
          }
        }

        children.sort((a, b) => {
          if (a.kind === b.kind)
            return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
          return a.kind === 'directory' ? -1 : 1
        })

        return {
          id: currentPath,
          name: handle.name,
          path: currentPath,
          kind: 'directory',
          children
        }
      }

      const rootTree = await buildBrowserTree(dirHandle, dirHandle.name)
      const ws = {
        id: `ws_web_${Date.now()}`,
        name: dirHandle.name || 'Workspace',
        path: dirHandle.name,
        created_at: Date.now(),
        last_indexed: 0
      }

      openTabs.forEach((t) => closeTab(t.id))
      setCurrentWorkspace(ws)
      setFiles(allIndexedFiles)
      setFileTree(rootTree)
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        console.warn('[FileExplorer] showDirectoryPicker fallback:', err)
        triggerBrowserFolderPicker()
      }
    }
  }

  const triggerBrowserFolderPicker = () => {
    const input = document.createElement('input')
    input.type = 'file'
    // @ts-ignore
    input.webkitdirectory = true
    // @ts-ignore
    input.directory = true
    input.multiple = true
    input.style.position = 'fixed'
    input.style.top = '-1000px'

    input.onchange = async (e: any) => {
      const rawFiles: File[] = Array.from(e.target.files || [])
      const valid = rawFiles.filter((f) => {
        const ext = f.name.split('.').pop()?.toLowerCase()
        return ext === 'pdf' || ext === 'pptx' || ext === 'docx'
      })

      if (valid.length === 0) return

      if (!(window as any).__browserFiles) {
        ;(window as any).__browserFiles = new Map<string, File>()
      }
      valid.forEach((f) => (window as any).__browserFiles.set(f.name, f))

      const folderName = valid[0].webkitRelativePath?.split('/')[0] || 'Tài Liệu Học Tập'
      const ws = {
        id: `ws_web_${Date.now()}`,
        name: folderName,
        path: folderName,
        created_at: Date.now(),
        last_indexed: 0
      }

      const indexedFiles = valid.map((f, idx) => ({
        id: `file_web_${idx}_${Date.now()}`,
        workspace_id: ws.id,
        filename: f.name,
        file_type: f.name.split('.').pop()?.toLowerCase() as 'pdf' | 'pptx' | 'docx',
        file_path: f.name,
        total_pages: 1,
        chunk_count: 0
      }))

      const tree: FileNode = {
        id: ws.id,
        name: folderName,
        path: folderName,
        kind: 'directory',
        children: indexedFiles.map((f) => ({
          id: f.id,
          name: f.filename,
          path: f.file_path,
          kind: 'file',
          fileType: f.file_type
        }))
      }

      openTabs.forEach((t) => closeTab(t.id))
      setCurrentWorkspace(ws)
      setFiles(indexedFiles)
      setFileTree(tree)
    }

    document.body.appendChild(input)
    input.click()
    setTimeout(() => {
      if (document.body.contains(input)) document.body.removeChild(input)
    }, 1000)
  }

  const handleRefresh = async (): Promise<void> => {
    if (!currentWorkspace?.path) return
    try {
      setIsRefreshing(true)
      if (window.electronAPI?.openWorkspaceAndScan) {
        const res = await window.electronAPI.openWorkspaceAndScan(currentWorkspace.path)
        if (res) {
          setCurrentWorkspace(res.workspace)
          setFiles(res.files)
          if (res.tree) setFileTree(res.tree)
        }
      }
    } finally {
      setIsRefreshing(false)
    }
  }

  const handleCollapseAll = () => {
    setCollapseTrigger((prev) => prev + 1)
  }

  const handleCreateSubmit = async (e: React.KeyboardEvent | React.FocusEvent) => {
    if ('key' in e && e.key !== 'Enter' && e.key !== 'Escape') return

    if ('key' in e && e.key === 'Escape') {
      setCreatingType(null)
      setNewItemName('')
      return
    }

    const trimmed = newItemName.trim()
    if (!trimmed || !currentWorkspace?.path) {
      setCreatingType(null)
      setNewItemName('')
      return
    }

    try {
      if (creatingType === 'file' && window.electronAPI?.createFile) {
        await window.electronAPI.createFile(currentWorkspace.path, trimmed)
        await handleRefresh()
      } else if (creatingType === 'folder' && window.electronAPI?.createFolder) {
        await window.electronAPI.createFolder(currentWorkspace.path, trimmed)
        await handleRefresh()
      }
    } catch (err) {
      console.error('[FileExplorer] Error creating item:', err)
    } finally {
      setCreatingType(null)
      setNewItemName('')
    }
  }

  const getEditorIcon = (filename: string) => {
    const ext = filename.split('.').pop()?.toLowerCase() || ''
    if (ext === 'pdf') return <FileText size={14} color="#ef4444" style={{ marginRight: 6 }} />
    if (ext === 'pptx') return <Presentation size={14} color="#f59e0b" style={{ marginRight: 6 }} />
    if (ext === 'docx') return <FileText size={14} color="#3b82f6" style={{ marginRight: 6 }} />
    if (ext === 'ts' || ext === 'tsx') {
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
    if (ext === 'js' || ext === 'jsx') {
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
    if (ext === 'md') {
      return (
        <span style={{ color: '#38bdf8', fontSize: '10px', fontWeight: 800, marginRight: 6 }}>
          M↓
        </span>
      )
    }
    if (['png', 'jpg', 'jpeg', 'svg', 'webp'].includes(ext)) {
      return <ImageIcon size={14} color="#34d399" style={{ marginRight: 6 }} />
    }
    return <File size={14} color="#94a3b8" style={{ marginRight: 6 }} />
  }

  return (
    <div className="vsc-sidebar">
      {/* Sidebar Main Explorer Header */}
      <div className="sidebar-header-row">
        <span>EXPLORER</span>
      </div>

      <div style={{ flex: 1, overflowY: 'auto' }}>
        {/* ==============================================================
            SECTION 1: OPEN EDITORS (1:1 VS Code)
            ============================================================== */}
        <div className="accordion-section">
          <div
            className="accordion-header"
            onClick={() => setIsOpenEditorsExpanded(!isOpenEditorsExpanded)}
          >
            <div className="accordion-header-left">
              {isOpenEditorsExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <span>OPEN EDITORS</span>
              {openTabs.length > 0 && (
                <span
                  style={{
                    fontSize: '0.66rem',
                    color: 'var(--vsc-text-dim)',
                    marginLeft: 4
                  }}
                >
                  ({openTabs.length})
                </span>
              )}
            </div>
            {openTabs.length > 0 && (
              <div
                className="accordion-header-actions"
                onClick={(e) => {
                  e.stopPropagation()
                  openTabs.forEach((t) => closeTab(t.id))
                }}
                title="Đóng tất cả tệp"
              >
                <button className="accordion-action-btn" type="button">
                  <X size={12} />
                </button>
              </div>
            )}
          </div>

          {isOpenEditorsExpanded && (
            <div className="open-editors-list">
              {openTabs.length === 0 ? (
                <div style={{ padding: '4px 18px', fontSize: '0.72rem', color: '#666' }}>
                  Chưa mở tệp nào
                </div>
              ) : (
                openTabs.map((tab) => {
                  const isActive = activeFile?.id === tab.id
                  return (
                    <div
                      key={tab.id}
                      className={`open-editor-item ${isActive ? 'active' : ''}`}
                      onClick={() => setActiveFile(tab)}
                      title={tab.file_path}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', overflow: 'hidden' }}>
                        {getEditorIcon(tab.filename)}
                        <span
                          style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {tab.filename}
                        </span>
                      </div>
                      <button
                        className="close-btn"
                        title="Đóng tệp"
                        onClick={(e) => {
                          e.stopPropagation()
                          closeTab(tab.id)
                        }}
                      >
                        <X size={12} />
                      </button>
                    </div>
                  )
                })
              )}
            </div>
          )}
        </div>

        {/* ==============================================================
            SECTION 2: WORKSPACE TREE (DoAn2 1:1 VS Code)
            ============================================================== */}
        <div className="accordion-section" style={{ marginTop: 2 }}>
          <div
            className="accordion-header"
            onClick={() => setIsWorkspaceExpanded(!isWorkspaceExpanded)}
          >
            <div className="accordion-header-left">
              {isWorkspaceExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <span style={{ fontWeight: 700 }}>
                {currentWorkspace ? currentWorkspace.name.toUpperCase() : 'NO WORKSPACE OPEN'}
              </span>
            </div>

            {currentWorkspace && (
              <div className="accordion-header-actions" onClick={(e) => e.stopPropagation()}>
                <button
                  className="accordion-action-btn"
                  title="Tệp mới (New File)"
                  type="button"
                  onClick={() => {
                    setIsWorkspaceExpanded(true)
                    setCreatingType('file')
                    setNewItemName('')
                  }}
                >
                  <FilePlus size={13} />
                </button>
                <button
                  className="accordion-action-btn"
                  title="Thư mục mới (New Folder)"
                  type="button"
                  onClick={() => {
                    setIsWorkspaceExpanded(true)
                    setCreatingType('folder')
                    setNewItemName('')
                  }}
                >
                  <FolderPlus size={13} />
                </button>
                <button
                  className="accordion-action-btn"
                  title="Tạo Index toàn bộ tài liệu (RAG)"
                  type="button"
                  onClick={handleIndexAll}
                  disabled={isIndexing}
                >
                  <Database size={13} className={isIndexing ? 'pulse-icon' : ''} color={isIndexing ? '#f59e0b' : 'currentColor'} />
                </button>
                <button
                  className="accordion-action-btn"
                  title="Quét lại thư mục (Refresh)"
                  type="button"
                  onClick={handleRefresh}
                >
                  <RefreshCw size={12} className={isRefreshing ? 'spin-icon' : ''} />
                </button>
                <button
                  className="accordion-action-btn"
                  title="Thu gọn tất cả thư mục (Collapse Folders)"
                  type="button"
                  onClick={handleCollapseAll}
                >
                  <ChevronsDownUp size={13} />
                </button>
              </div>
            )}
          </div>

          {isWorkspaceExpanded && (
            <div>
              {/* Optional Quick File Filter */}
              {files.length > 5 && (
                <div style={{ padding: '3px 8px 5px 8px' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      backgroundColor: 'rgba(0,0,0,0.3)',
                      borderRadius: 3,
                      border: '1px solid var(--vsc-border)',
                      padding: '2px 6px',
                      gap: 6
                    }}
                  >
                    <Search size={11} color="#64748b" />
                    <input
                      type="text"
                      placeholder="Tìm tệp..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        outline: 'none',
                        color: '#cbd5e1',
                        fontSize: '0.72rem',
                        width: '100%'
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Indexing Progress */}
              {isIndexing && indexTotal > 0 && (
                <div style={{ padding: '4px 12px 8px 12px' }}>
                  <ProgressBar 
                    progress={(indexProgress / indexTotal) * 100} 
                    label={indexLabel || `Indexing ${indexProgress}/${indexTotal}...`} 
                  />
                </div>
              )}

              {/* Inline File / Folder Creator */}
              {creatingType && (
                <div className="tree-create-input-row">
                  {creatingType === 'file' ? (
                    <File size={13} color="#94a3b8" />
                  ) : (
                    <FolderOpen size={13} color="#60a5fa" />
                  )}
                  <input
                    type="text"
                    className="tree-create-input"
                    placeholder={creatingType === 'file' ? 'Tên tệp...' : 'Tên thư mục...'}
                    value={newItemName}
                    autoFocus
                    onChange={(e) => setNewItemName(e.target.value)}
                    onKeyDown={handleCreateSubmit}
                    onBlur={handleCreateSubmit}
                  />
                </div>
              )}

              {!currentWorkspace ? (
                <div style={{ padding: '16px 12px', textAlign: 'center' }}>
                  <p style={{ fontSize: '0.76rem', color: '#94a3b8', marginBottom: 12 }}>
                    Chưa mở thư mục làm việc.
                  </p>
                  <button
                    className="btn-primary"
                    style={{ fontSize: '0.74rem', padding: '5px 12px', margin: '0 auto' }}
                    onClick={handleOpenFolder}
                    type="button"
                  >
                    <FolderOpen size={13} />
                    <span>Mở Thư Mục</span>
                  </button>
                </div>
              ) : displayedTree && displayedTree.children && displayedTree.children.length > 0 ? (
                <div className="vsc-tree-container">
                  {displayedTree.children.map((node) => (
                    <FileTreeItem
                      key={node.id || node.path}
                      node={node}
                      level={0}
                      activeFilePath={activeFile?.file_path}
                      onOpenFile={openFile}
                      allIndexedFiles={files}
                      collapseTrigger={collapseTrigger}
                    />
                  ))}
                </div>
              ) : (
                <div style={{ padding: '12px 14px', fontSize: '0.74rem', color: '#888' }}>
                  Thư mục trống.
                </div>
              )}
            </div>
          )}
        </div>

        {/* ==============================================================
            SECTION 3: OUTLINE (1:1 VS Code)
            ============================================================== */}
        <div className="accordion-section" style={{ marginTop: 2 }}>
          <div
            className="accordion-header"
            onClick={() => setIsOutlineExpanded(!isOutlineExpanded)}
          >
            <div className="accordion-header-left">
              {isOutlineExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <span>OUTLINE</span>
            </div>
          </div>

          {isOutlineExpanded && (
            <div style={{ padding: '6px 14px', fontSize: '0.74rem', color: '#94a3b8' }}>
              {activeFile ? (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <Info size={13} color="#8b5cf6" />
                    <strong style={{ color: '#e2e8f0' }}>{activeFile.filename}</strong>
                  </div>
                  <div style={{ paddingLeft: 19, fontSize: '0.72rem', color: '#888' }}>
                    <div>Định dạng: {activeFile.file_type.toUpperCase()}</div>
                    <div>Số trang: {activeFile.total_pages || 1}</div>
                    <div style={{ wordBreak: 'break-all', marginTop: 4, color: '#666' }}>
                      {activeFile.file_path}
                    </div>
                  </div>
                </div>
              ) : (
                <span>Không có tài liệu nào đang mở.</span>
              )}
            </div>
          )}
        </div>

        {/* ==============================================================
            SECTION 4: TIMELINE (1:1 VS Code)
            ============================================================== */}
        <div className="accordion-section" style={{ marginTop: 2 }}>
          <div
            className="accordion-header"
            onClick={() => setIsTimelineExpanded(!isTimelineExpanded)}
          >
            <div className="accordion-header-left">
              {isTimelineExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <span>TIMELINE</span>
            </div>
          </div>

          {isTimelineExpanded && (
            <div style={{ padding: '6px 14px', fontSize: '0.72rem', color: '#888' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '3px 0' }}>
                <Sparkles size={12} color="#38bdf8" />
                <span>Noesis Workspace Active</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
