import React, { useEffect, useState } from 'react'
import { IndexedFile, DocxParseData } from '../../types'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { Loader2, AlertCircle } from 'lucide-react'

interface DocxViewerProps {
  file: IndexedFile
}

export const DocxViewer: React.FC<DocxViewerProps> = ({ file }) => {
  const [data, setData] = useState<DocxParseData | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  const zoomLevel = useWorkspaceStore((state) => state.zoomLevel)

  useEffect(() => {
    let isCancelled = false

    async function loadDocx() {
      try {
        setLoading(true)
        setError(null)
        setData(null)

        if (!window.electronAPI?.readDocx) {
          throw new Error('electronAPI.readDocx is not available in preload.')
        }

        const res = await window.electronAPI.readDocx(file.file_path)
        if (!isCancelled) {
          setData(res)
        }
      } catch (err: any) {
        if (!isCancelled) {
          console.error('[DocxViewer] Failed to parse docx:', err)
          setError(err.message || 'Không thể đọc tệp Word (.docx).')
        }
      } finally {
        if (!isCancelled) {
          setLoading(false)
        }
      }
    }

    loadDocx()

    return () => {
      isCancelled = true
    }
  }, [file.file_path])

  if (error) {
    return (
      <div className="viewer-error-container">
        <AlertCircle size={36} color="#ef4444" />
        <h3 style={{ color: '#fff', margin: '12px 0 6px 0' }}>Lỗi đọc tài liệu Word</h3>
        <p style={{ color: '#94a3b8', fontSize: '0.82rem', maxWidth: 420, textAlign: 'center' }}>
          {error}
        </p>
      </div>
    )
  }

  const zoomScale = zoomLevel / 100

  return (
    <div className="docx-viewer-container">
      {loading && (
        <div className="viewer-loading-overlay">
          <Loader2 size={32} className="spin-icon" color="#3b82f6" />
          <span style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>Đang nạp tài liệu Word...</span>
        </div>
      )}

      <div className="docx-content-wrapper">
        <div
          className="docx-paper-sheet"
          style={{
            zoom: zoomScale !== 1 ? zoomScale : undefined
          }}
        >
          {data?.html ? (
            <div className="docx-rendered-html" dangerouslySetInnerHTML={{ __html: data.html }} />
          ) : (
            !loading && (
              <p style={{ color: '#64748b', fontStyle: 'italic', textAlign: 'center' }}>
                Tài liệu không có nội dung văn bản.
              </p>
            )
          )}
        </div>
      </div>
    </div>
  )
}
