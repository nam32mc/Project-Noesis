/**
 * ===================================================================================
 * MULTI-FORMAT DOCUMENT VIEWER (src/components/viewer/DocumentViewer.tsx)
 * ===================================================================================
 * Vai trò:
 *  - Bộ hiển thị tài liệu trung tâm (Cột thứ 3 trong giao diện 4 cột).
 *  - Tự động nhận diện định dạng file để render component tương ứng:
 *      + PDF: Render từng trang bằng PDFViewer (pdfjs-dist Canvas) + Text Layer + BBox highlight.
 *      + DOCX: Render nội dung HTML trích xuất qua DocxViewer (mammoth.js).
 *      + PPTX: Render dạng slide trình chiếu từng trang qua PptxViewer (pptx2json).
 *      + Source code / Markdown: Render qua CodeViewer (syntax highlighting).
 *      + Hình ảnh (png, jpg...): Render qua ImageViewer.
 *  - Tích hợp thanh công cụ: Chuyển trang, Zoom in/out, Công cụ Visual Snapshot (khoanh vùng cắt ảnh trực tiếp).
 * ===================================================================================
 */

import React from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Camera,
  FolderOpen,
  Sparkles,
  X
} from 'lucide-react'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { TabBar } from './TabBar'
import { PDFViewer } from './PDFViewer'
import { DocxViewer } from './DocxViewer'
import { PptxViewer } from './PptxViewer'
import { CodeViewer } from './CodeViewer'
import { ImageViewer } from './ImageViewer'
import { FileNode } from '../../types'

export const DocumentViewer: React.FC = () => {
  const currentWorkspace = useWorkspaceStore((state) => state.currentWorkspace)
  const activeFile = useWorkspaceStore((state) => state.activeFile)
  const currentPage = useWorkspaceStore((state) => state.currentPage)
  const totalPages = useWorkspaceStore((state) => state.totalPages)
  const zoomLevel = useWorkspaceStore((state) => state.zoomLevel)
  const isSnapshotActive = useWorkspaceStore((state) => state.isSnapshotActive)
  const snapshotImage = useWorkspaceStore((state) => state.snapshotImage)

  const setCurrentPage = useWorkspaceStore((state) => state.setCurrentPage)
  const setZoomLevel = useWorkspaceStore((state) => state.setZoomLevel)
  const setIsSnapshotActive = useWorkspaceStore((state) => state.setIsSnapshotActive)
  const setSnapshotImage = useWorkspaceStore((state) => state.setSnapshotImage)
  const setCurrentWorkspace = useWorkspaceStore((state) => state.setCurrentWorkspace)
  const setFiles = useWorkspaceStore((state) => state.setFiles)
  const setFileTree = useWorkspaceStore((state) => state.setFileTree)
  const openTabs = useWorkspaceStore((state) => state.openTabs)
  const closeTab = useWorkspaceStore((state) => state.closeTab)

  const handleOpenWorkspace = async () => {
    try {
      if (window.electronAPI?.openWorkspaceAndScan) {
        const res = await window.electronAPI.openWorkspaceAndScan()
        if (res) {
          openTabs.forEach((t) => closeTab(t.id))
          setCurrentWorkspace(res.workspace)
          setFiles(res.files)
          setFileTree(res.tree)
        }
      } else if (typeof (window as any).showDirectoryPicker === 'function') {
        const dirHandle = await (window as any).showDirectoryPicker()
        if (!(window as any).__browserFiles) {
          ;(window as any).__browserFiles = new Map<string, File>()
        }

        const allIndexed: any[] = []
        async function buildTree(handle: any, currentPath: string): Promise<FileNode> {
          const children: FileNode[] = []
          for await (const entry of handle.values()) {
            if (entry.name.startsWith('~$') || entry.name === '.git') continue
            const entryPath = `${currentPath}/${entry.name}`
            if (entry.kind === 'directory') {
              const sub = await buildTree(entry, entryPath)
              children.push(sub)
            } else if (entry.kind === 'file') {
              const file = await entry.getFile()
              const ext = entry.name.split('.').pop()?.toLowerCase() || ''
              let fileType: any = 'other'
              if (['pdf', 'pptx', 'docx'].includes(ext)) {
                fileType = ext
                allIndexed.push({
                  id: entryPath,
                  workspace_id: 'ws_web',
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
              } else if (
                ['py', 'js', 'jsx', 'ts', 'tsx', 'html', 'css', 'sql', 'cpp', 'java'].includes(ext)
              ) {
                fileType = 'code'
              } else {
                fileType = 'text'
              }

              ;(window as any).__browserFiles.set(entry.name, file)
              ;(window as any).__browserFiles.set(entryPath, file)

              children.push({
                id: entryPath,
                name: entry.name,
                path: entryPath,
                kind: 'file',
                fileType,
                size: file.size
              })
            }
          }
          children.sort((a, b) => {
            if (a.kind === b.kind) return a.name.localeCompare(b.name)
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

        const root = await buildTree(dirHandle, dirHandle.name)
        const ws = {
          id: `ws_web_${Date.now()}`,
          name: dirHandle.name || 'Workspace',
          path: dirHandle.name,
          created_at: Date.now(),
          last_indexed: 0
        }

        openTabs.forEach((t) => closeTab(t.id))
        setCurrentWorkspace(ws)
        setFiles(allIndexed)
        setFileTree(root)
      } else {
        // Fallback for older browsers
        const input = document.createElement('input')
        input.type = 'file'
        // @ts-ignore
        input.webkitdirectory = true
        // @ts-ignore
        input.directory = true
        input.multiple = true
        input.style.position = 'fixed'
        input.style.top = '-1000px'
        input.style.left = '-1000px'
        input.style.opacity = '0'

        input.onchange = async (e: any) => {
          const rawFiles: File[] = Array.from(e.target.files || [])
          const valid = rawFiles.filter((f) => {
            const ext = f.name.split('.').pop()?.toLowerCase()
            return ext === 'pdf' || ext === 'pptx' || ext === 'docx'
          })

          if (valid.length === 0) {
            alert('Không tìm thấy tài liệu PDF, PPTX hoặc DOCX nào trong thư mục đã chọn.')
            return
          }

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

          openTabs.forEach((t) => closeTab(t.id))
          setCurrentWorkspace(ws)
          setFiles(indexedFiles)
        }

        document.body.appendChild(input)
        input.click()
        setTimeout(() => {
          if (document.body.contains(input)) {
            document.body.removeChild(input)
          }
        }, 1000)
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return
      console.error('[DocumentViewer] Error opening workspace:', err)
      alert('Không thể mở thư mục: ' + (err?.message || err))
    }
  }

  const [pageInputVal, setPageInputVal] = React.useState<string>(String(currentPage))

  React.useEffect(() => {
    setPageInputVal(String(currentPage))
  }, [currentPage])

  const handleCommitPage = () => {
    const val = parseInt(pageInputVal, 10)
    if (!isNaN(val) && val >= 1 && val <= totalPages) {
      setCurrentPage(val)
    } else {
      setPageInputVal(String(currentPage))
    }
  }

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1)
    }
  }

  const handleNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1)
    }
  }

  // Keyboard navigation for documents (PgUp, PgDn, Arrow keys when not typing)
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName.toLowerCase()
      if (activeTag === 'input' || activeTag === 'textarea') return

      if (e.key === 'PageUp') {
        e.preventDefault()
        handlePrevPage()
      } else if (e.key === 'PageDown') {
        e.preventDefault()
        handleNextPage()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [currentPage, totalPages])

  return (
    <div className="document-viewer-container">
      {/* 1. Multi-document Tab Bar */}
      <TabBar />

      {/* 2. Breadcrumbs Bar */}
      <div className="vsc-breadcrumbs">
        <span style={{ color: 'var(--vsc-text-dim)' }}>
          {currentWorkspace ? currentWorkspace.name : 'NOESIS'}
        </span>
        {activeFile && (
          <>
            <span>›</span>
            <span style={{ color: 'var(--vsc-text-bright)' }}>{activeFile.filename}</span>
            {['pdf', 'pptx', 'docx'].includes(activeFile.file_type) && (
              <>
                <span>›</span>
                <span style={{ color: 'var(--accent-purple-light)' }}>
                  Trang {currentPage} / {totalPages}
                </span>
              </>
            )}
          </>
        )}
      </div>

      {/* 3. Floating Document Toolbar (Only for PDF, DOCX, PPTX) */}
      {activeFile && ['pdf', 'pptx', 'docx'].includes(activeFile.file_type) && (
        <div className="doc-floating-toolbar">
          {/* Page navigation */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              className="sidebar-icon-btn"
              title="Trang trước (PgUp)"
              disabled={currentPage <= 1}
              onClick={handlePrevPage}
              type="button"
            >
              <ChevronLeft size={16} />
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.74rem' }}>
              <span>Trang</span>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={pageInputVal}
                onChange={(e) => setPageInputVal(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleCommitPage()
                    ;(e.target as HTMLInputElement).blur()
                  }
                }}
                onBlur={handleCommitPage}
                className="doc-page-input"
                title="Nhập số trang và nhấn Enter để chuyển đến"
              />
              <span style={{ color: 'var(--vsc-text-dim)' }}>/ {totalPages}</span>
            </div>
            <button
              className="sidebar-icon-btn"
              title="Trang sau (PgDn)"
              disabled={currentPage >= totalPages}
              onClick={handleNextPage}
              type="button"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Center info / Snapshot alert / Snapshot preview chip */}
          {isSnapshotActive ? (
            <div
              style={{
                fontSize: '0.72rem',
                color: 'var(--accent-amber)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                backgroundColor: 'rgba(245, 158, 11, 0.1)',
                padding: '2px 8px',
                borderRadius: 4,
                border: '1px solid rgba(245, 158, 11, 0.3)'
              }}
            >
              <span>✂️ Kéo chuột trên PDF để khoanh vùng công thức / hình vẽ...</span>
              <button
                className="btn-secondary"
                style={{ padding: '1px 6px', fontSize: '0.68rem' }}
                onClick={() => setIsSnapshotActive(false)}
                type="button"
              >
                Hủy (Esc)
              </button>
            </div>
          ) : snapshotImage ? (
            <div
              style={{
                fontSize: '0.72rem',
                color: '#38bdf8',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                backgroundColor: 'rgba(56, 189, 248, 0.12)',
                padding: '2px 8px',
                borderRadius: 4,
                border: '1px solid rgba(56, 189, 248, 0.3)'
              }}
            >
              <span>📸 Đã chụp vùng ảnh! Sẵn sàng hỏi Gemini Flash</span>
              <button
                className="sidebar-icon-btn"
                style={{ padding: 2 }}
                title="Xóa ảnh chụp"
                onClick={() => setSnapshotImage(null)}
                type="button"
              >
                <X size={12} />
              </button>
            </div>
          ) : null}

          {/* Right Tools (Zoom & Snapshot) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <button
                className="sidebar-icon-btn"
                title="Thu nhỏ"
                onClick={() => setZoomLevel(Math.max(50, zoomLevel - 15))}
                type="button"
              >
                <ZoomOut size={14} />
              </button>
              <span
                style={{ fontSize: '0.72rem', minWidth: 42, textAlign: 'center', color: '#cbd5e1' }}
              >
                {zoomLevel}%
              </span>
              <button
                className="sidebar-icon-btn"
                title="Phóng to"
                onClick={() => setZoomLevel(Math.min(220, zoomLevel + 15))}
                type="button"
              >
                <ZoomIn size={14} />
              </button>
            </div>

            {activeFile.file_type === 'pdf' && (
              <button
                className={`btn-secondary ${isSnapshotActive ? 'active' : ''}`}
                style={{
                  padding: '3px 10px',
                  fontSize: '0.72rem',
                  borderColor: isSnapshotActive ? 'var(--accent-amber)' : 'var(--vsc-border-light)',
                  color: isSnapshotActive ? 'var(--accent-amber)' : 'var(--vsc-text)'
                }}
                onClick={() => setIsSnapshotActive(!isSnapshotActive)}
                title="Visual Snapshot: Khoanh vùng chụp ảnh công thức/đồ thị gửi Gemini 2.0 Flash"
                type="button"
              >
                <Camera size={13} color={isSnapshotActive ? '#f59e0b' : '#94a3b8'} />
                <span>Snapshot</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* 4. Active Document Body or Empty State */}
      <div className="doc-content-area">
        {!activeFile ? (
          <div className="viewer-empty-state">
            <div className="empty-state-badge">
              <Sparkles size={28} color="#a855f7" />
            </div>
            <h2
              style={{ color: '#fff', fontSize: '1.2rem', margin: '14px 0 6px 0', fontWeight: 600 }}
            >
              Không có tài liệu hoặc tệp nào đang mở
            </h2>
            <p
              style={{
                color: '#94a3b8',
                fontSize: '0.84rem',
                maxWidth: 460,
                textAlign: 'center',
                lineHeight: 1.6,
                marginBottom: 20
              }}
            >
              Mở thư mục chứa tài liệu học tập hoặc dự án để Noesis hiển thị toàn bộ cây thư mục
              chuẩn VS Code, đọc mã nguồn, slide và tài liệu ôn thi.
            </p>
            <button className="btn-primary" onClick={handleOpenWorkspace} type="button">
              <FolderOpen size={16} />
              <span>Mở Thư Mục</span>
            </button>
          </div>
        ) : activeFile.file_type === 'pdf' ? (
          <PDFViewer key={activeFile.id} file={activeFile} />
        ) : activeFile.file_type === 'docx' ? (
          <DocxViewer key={activeFile.id} file={activeFile} />
        ) : activeFile.file_type === 'pptx' ? (
          <PptxViewer key={activeFile.id} file={activeFile} />
        ) : activeFile.file_type === 'image' ? (
          <ImageViewer key={activeFile.id} file={activeFile} />
        ) : (
          <CodeViewer key={activeFile.id} file={activeFile} />
        )}
      </div>
    </div>
  )
}
