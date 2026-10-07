import React, { useEffect, useState } from 'react'
import { IndexedFile, PptxParseData, PptxSlideData } from '../../types'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { Loader2, AlertCircle, Presentation, ChevronLeft, ChevronRight } from 'lucide-react'

interface PptxViewerProps {
  file: IndexedFile
}

export const PptxViewer: React.FC<PptxViewerProps> = ({ file }) => {
  const [data, setData] = useState<PptxParseData | null>(null)
  const [activeSlideIndex, setActiveSlideIndex] = useState<number>(0)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  const zoomLevel = useWorkspaceStore((state) => state.zoomLevel)
  const currentPage = useWorkspaceStore((state) => state.currentPage)
  const setTotalPages = useWorkspaceStore((state) => state.setTotalPages)
  const setCurrentPage = useWorkspaceStore((state) => state.setCurrentPage)

  useEffect(() => {
    let isCancelled = false

    async function loadPptx() {
      try {
        setLoading(true)
        setError(null)
        setData(null)

        if (!window.electronAPI?.readPptx) {
          throw new Error('electronAPI.readPptx is not available in preload.')
        }

        const res = await window.electronAPI.readPptx(file.file_path)
        if (!isCancelled) {
          setData(res)
          setActiveSlideIndex(0)
          setTotalPages(res.totalSlides)
          setCurrentPage(1)
        }
      } catch (err: any) {
        if (!isCancelled) {
          console.error('[PptxViewer] Failed to parse pptx:', err)
          setError(err.message || 'Không thể đọc tệp PowerPoint (.pptx).')
        }
      } finally {
        if (!isCancelled) {
          setLoading(false)
        }
      }
    }

    loadPptx()

    return () => {
      isCancelled = true
    }
  }, [file.file_path, setTotalPages, setCurrentPage])

  const slides: PptxSlideData[] = data?.slides || []

  // Synchronize active slide when currentPage changes externally (e.g. from top toolbar Prev/Next or jump)
  useEffect(() => {
    if (slides.length > 0 && currentPage >= 1 && currentPage <= slides.length) {
      if (activeSlideIndex !== currentPage - 1) {
        setActiveSlideIndex(currentPage - 1)
      }
    }
  }, [currentPage, slides.length])

  const currentSlide = slides[activeSlideIndex]

  const handleSelectSlide = (idx: number) => {
    setActiveSlideIndex(idx)
    setCurrentPage(idx + 1)
  }

  const handlePrev = () => {
    if (activeSlideIndex > 0) {
      handleSelectSlide(activeSlideIndex - 1)
    }
  }

  const handleNext = () => {
    if (activeSlideIndex < slides.length - 1) {
      handleSelectSlide(activeSlideIndex + 1)
    }
  }

  if (error) {
    return (
      <div className="viewer-error-container">
        <AlertCircle size={36} color="#ef4444" />
        <h3 style={{ color: '#fff', margin: '12px 0 6px 0' }}>
          Lỗi đọc bài thuyết trình PowerPoint
        </h3>
        <p style={{ color: '#94a3b8', fontSize: '0.82rem', maxWidth: 420, textAlign: 'center' }}>
          {error}
        </p>
      </div>
    )
  }

  return (
    <div className="pptx-viewer-container">
      {loading && (
        <div className="viewer-loading-overlay">
          <Loader2 size={32} className="spin-icon" color="#fbbf24" />
          <span style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>
            Đang nạp slide PowerPoint...
          </span>
        </div>
      )}

      {/* Slide Thumbnails Rail */}
      <div className="pptx-sidebar-rail">
        <div className="pptx-rail-header">
          <Presentation size={14} color="#fbbf24" />
          <span>DANH SÁCH SLIDE ({slides.length})</span>
        </div>
        <div className="pptx-thumbnail-list">
          {slides.map((s, idx) => {
            const isSelected = idx === activeSlideIndex
            return (
              <div
                key={s.slideNumber}
                className={`pptx-thumbnail-card ${isSelected ? 'active' : ''}`}
                onClick={() => handleSelectSlide(idx)}
              >
                <div className="pptx-thumb-number">{s.slideNumber}</div>
                <div className="pptx-thumb-content">
                  <div className="pptx-thumb-title">{s.title || `Slide ${s.slideNumber}`}</div>
                  <div className="pptx-thumb-snippet">
                    {s.paragraphs[0] || 'Slide trống hoặc hình ảnh'}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Main Slide Stage */}
      <div className="pptx-main-stage">
        {currentSlide && (
          <div
            className="pptx-slide-canvas"
            style={{
              transform: `scale(${zoomLevel / 100})`,
              transformOrigin: 'top center'
            }}
          >
            {/* Top Bar of Slide */}
            <div className="pptx-slide-header">
              <span className="pptx-slide-badge">
                SLIDE {currentSlide.slideNumber} / {slides.length}
              </span>
              <span style={{ fontSize: '0.72rem', color: '#64748b' }}>{file.filename}</span>
            </div>

            {/* Slide Title */}
            <h1 className="pptx-slide-title">{currentSlide.title}</h1>

            {/* Slide Bullet points */}
            <div className="pptx-slide-body">
              {currentSlide.paragraphs.length > 0 ? (
                <ul className="pptx-bullet-list">
                  {currentSlide.paragraphs.map((p, pIdx) => (
                    <li key={pIdx} className="pptx-bullet-item">
                      {p}
                    </li>
                  ))}
                </ul>
              ) : (
                <div style={{ color: '#94a3b8', fontStyle: 'italic', padding: '24px 0' }}>
                  (Slide chứa sơ đồ/hình ảnh hoặc không có nội dung chữ trích xuất được)
                </div>
              )}
            </div>

            {/* Footer Navigation */}
            <div className="pptx-slide-footer">
              <button
                className="btn-secondary"
                disabled={activeSlideIndex === 0}
                onClick={handlePrev}
                type="button"
              >
                <ChevronLeft size={14} /> Trước
              </button>
              <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                Nhấn phím mũi tên hoặc chọn slide bên trái
              </span>
              <button
                className="btn-secondary"
                disabled={activeSlideIndex === slides.length - 1}
                onClick={handleNext}
                type="button"
              >
                Sau <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
