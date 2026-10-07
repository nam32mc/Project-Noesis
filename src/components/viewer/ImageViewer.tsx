import React, { useState, useEffect } from 'react'
import { ZoomIn, ZoomOut, RotateCcw, Image as ImageIcon, AlertCircle } from 'lucide-react'
import { IndexedFile } from '../../types'

interface ImageViewerProps {
  file: IndexedFile
}

export const ImageViewer: React.FC<ImageViewerProps> = ({ file }) => {
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [scale, setScale] = useState<number>(1)
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null)

  useEffect(() => {
    let isMounted = true
    let createdUrl: string | null = null

    setLoading(true)
    setError(null)
    setScale(1)
    setDimensions(null)

    const loadImage = async () => {
      try {
        if (window.electronAPI?.readFileBuffer) {
          const buffer = await window.electronAPI.readFileBuffer(file.file_path)
          const ext = file.filename.split('.').pop()?.toLowerCase() || 'png'
          const mime = ext === 'svg' ? 'image/svg+xml' : `image/${ext === 'jpg' ? 'jpeg' : ext}`
          const blob = new Blob([buffer.buffer as ArrayBuffer], { type: mime })
          createdUrl = URL.createObjectURL(blob)
        } else if ((window as any).__browserFiles?.has(file.file_path)) {
          const browserFile = (window as any).__browserFiles.get(file.file_path)
          createdUrl = URL.createObjectURL(browserFile)
        } else if ((window as any).__browserFiles?.has(file.filename)) {
          const browserFile = (window as any).__browserFiles.get(file.filename)
          createdUrl = URL.createObjectURL(browserFile)
        } else {
          throw new Error('Không thể tải dữ liệu ảnh.')
        }

        if (isMounted) {
          setImageUrl(createdUrl)
          setLoading(false)
        }
      } catch (err: any) {
        console.error('[ImageViewer] Error loading image:', err)
        if (isMounted) {
          setError(err?.message || 'Không thể hiển thị ảnh.')
          setLoading(false)
        }
      }
    }

    loadImage()

    return () => {
      isMounted = false
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl)
      }
    }
  }, [file.file_path, file.filename])

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget
    setDimensions({ width: img.naturalWidth, height: img.naturalHeight })
  }

  const fileSizeStr = file.size
    ? file.size < 1024
      ? `${file.size} B`
      : `${(file.size / 1024).toFixed(1)} KB`
    : ''

  return (
    <div className="image-viewer-container">
      {/* 1. Header Toolbar */}
      <div className="code-toolbar">
        <div className="code-toolbar-left">
          <ImageIcon size={15} color="#34d399" />
          <span className="code-file-name" title={file.file_path}>
            {file.filename}
          </span>
          {dimensions && (
            <span className="code-meta-info">
              {dimensions.width} × {dimensions.height} px {fileSizeStr && `• ${fileSizeStr}`}
            </span>
          )}
        </div>

        <div className="code-toolbar-right">
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              className="sidebar-icon-btn"
              title="Thu nhỏ"
              onClick={() => setScale((s) => Math.max(0.2, s - 0.15))}
              type="button"
            >
              <ZoomOut size={14} />
            </button>
            <span
              style={{ fontSize: '0.72rem', minWidth: 42, textAlign: 'center', color: '#cbd5e1' }}
            >
              {Math.round(scale * 100)}%
            </span>
            <button
              className="sidebar-icon-btn"
              title="Phóng to"
              onClick={() => setScale((s) => Math.min(4, s + 0.15))}
              type="button"
            >
              <ZoomIn size={14} />
            </button>
            <button
              className="sidebar-icon-btn"
              title="Kích thước gốc"
              onClick={() => setScale(1)}
              type="button"
            >
              <RotateCcw size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* 2. Content */}
      <div className="image-stage-area">
        {loading ? (
          <div className="code-loading-box">
            <div className="spinner-border" />
            <p style={{ marginTop: 12, color: '#94a3b8', fontSize: '0.82rem' }}>
              Đang tải hình ảnh...
            </p>
          </div>
        ) : error ? (
          <div className="code-error-box">
            <AlertCircle size={32} color="#f87171" />
            <p style={{ color: '#f87171', marginTop: 12, fontWeight: 600 }}>{error}</p>
          </div>
        ) : imageUrl ? (
          <div className="image-viewport">
            <img
              src={imageUrl}
              alt={file.filename}
              onLoad={handleImageLoad}
              style={{
                transform: `scale(${scale})`,
                transformOrigin: 'center center',
                transition: 'transform 0.12s ease-out'
              }}
              className="rendered-image"
            />
          </div>
        ) : null}
      </div>
    </div>
  )
}
