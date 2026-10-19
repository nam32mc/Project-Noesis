import React, { useState, useEffect, useRef, useCallback } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Loader2,
  AlertCircle,
  Presentation
} from 'lucide-react'
import { PPTXViewer } from 'pptxviewjs'
import { ipc } from '../../lib/ipc'
import { useWorkspaceStore } from '../../stores/workspaceStore'

interface PptxViewerProps {
  fileId: string
  active: boolean
}

export const PptxViewer: React.FC<PptxViewerProps> = ({ fileId, active }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<PPTXViewer | null>(null)
  const hasLoadedRef = useRef<boolean>(false)

  const pendingJump = useWorkspaceStore((s) => s.pendingJump)
  const clearJump = useWorkspaceStore((s) => s.clearJump)

  const [slideCount, setSlideCount] = useState<number>(0)
  const [currentSlide, setCurrentSlide] = useState<number>(1) // 1-based index cho người dùng
  const [slideInput, setSlideInput] = useState<string>('1')
  const [scale, setScale] = useState<number>(1.0)
  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [highlightNonce, setHighlightNonce] = useState<number | null>(null)

  // Hàm render slide hiện tại lên canvas
  const renderCurrentSlide = useCallback(async (slideIndex: number, currentScale = scale) => {
    const viewer = viewerRef.current
    const canvas = canvasRef.current
    if (!viewer || !canvas) return

    try {
      await viewer.renderSlide(slideIndex, canvas, {
        scale: currentScale,
        quality: 'high'
      })
    } catch (err) {
      console.error('Lỗi khi vẽ slide:', err)
    }
  }, [scale])

  // Nạp tệp PPTX bằng pptxviewjs
  const loadDocument = useCallback(async () => {
    if (hasLoadedRef.current) return
    hasLoadedRef.current = true
    setLoading(true)
    setError(null)

    try {
      const bytes = await ipc('file:readBinary', { fileId })
      const buffer = bytes.slice().buffer

      const viewer = new PPTXViewer({
        canvas: canvasRef.current,
        slideSizeMode: 'fit'
      })

      await viewer.loadFile(buffer)
      viewerRef.current = viewer

      const count = viewer.getSlideCount()
      setSlideCount(count)
      setCurrentSlide(1)
      setSlideInput('1')

      // Render slide 1 (0-based)
      if (canvasRef.current) {
        await viewer.renderSlide(0, canvasRef.current, { scale: 1.0, quality: 'high' })
      }
    } catch (err) {
      console.error('Không thể nạp tệp PPTX:', err)
      setError(err instanceof Error ? err.message : 'Không thể tải tệp trình chiếu PowerPoint')
    } finally {
      setLoading(false)
    }
  }, [fileId])

  useEffect(() => {
    if (active && !hasLoadedRef.current) {
      loadDocument()
    }
  }, [active, loadDocument])

  // Điều hướng chuyển slide
  const goToSlide = useCallback(
    async (pageNum: number) => {
      const target = Math.max(1, Math.min(pageNum, slideCount))
      setCurrentSlide(target)
      setSlideInput(String(target))
      await renderCurrentSlide(target - 1)
    },
    [slideCount, renderCurrentSlide]
  )

  const handleNext = useCallback(async () => {
    if (currentSlide < slideCount) {
      await goToSlide(currentSlide + 1)
    }
  }, [currentSlide, slideCount, goToSlide])

  const handlePrev = useCallback(async () => {
    if (currentSlide > 1) {
      await goToSlide(currentSlide - 1)
    }
  }, [currentSlide, goToSlide])

  // Phím tắt mũi tên trái/phải để chuyển slide khi tab active
  useEffect(() => {
    if (!active) return

    const handleKeyDown = (e: KeyboardEvent): void => {
      const tag = (document.activeElement?.tagName || '').toLowerCase()
      if (tag === 'input' || tag === 'textarea') return

      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault()
        void handleNext()
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault()
        void handlePrev()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [active, handleNext, handlePrev])

  // Xử lý pendingJump: click vào trích dẫn AI nhảy đến slide chỉ định
  useEffect(() => {
    if (!active || !viewerRef.current || slideCount === 0) return
    if (!pendingJump || pendingJump.fileId !== fileId) return
    if (pendingJump.locator.kind !== 'pptx') return

    const targetSlide = pendingJump.locator.slide
    void goToSlide(targetSlide)
    setHighlightNonce(pendingJump.nonce)

    const timer = setTimeout(() => {
      setHighlightNonce(null)
    }, 2500)

    clearJump()
    return () => clearTimeout(timer)
  }, [pendingJump, active, slideCount, fileId, goToSlide, clearJump])

  // Xử lý zoom
  const handleZoomIn = async (): Promise<void> => {
    const next = Math.min(Number((scale + 0.15).toFixed(2)), 2.5)
    setScale(next)
    await renderCurrentSlide(currentSlide - 1, next)
  }

  const handleZoomOut = async (): Promise<void> => {
    const next = Math.max(Number((scale - 0.15).toFixed(2)), 0.5)
    setScale(next)
    await renderCurrentSlide(currentSlide - 1, next)
  }

  const handleResetZoom = async (): Promise<void> => {
    setScale(1.0)
    await renderCurrentSlide(currentSlide - 1, 1.0)
  }

  if (loading) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          gap: '12px',
          color: 'var(--text-muted)'
        }}
      >
        <Loader2 size={24} className="animate-spin" />
        <span style={{ fontSize: '12px' }}>Đang nạp trình chiếu PowerPoint...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          padding: '24px',
          gap: '12px',
          color: 'var(--danger)',
          textAlign: 'center'
        }}
      >
        <AlertCircle size={32} />
        <div style={{ fontSize: '13px', fontWeight: 500 }}>Lỗi tải tệp PPTX</div>
        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{error}</div>
        <button
          type="button"
          onClick={() => {
            hasLoadedRef.current = false
            void loadDocument()
          }}
          style={{
            background: 'var(--bg-card)',
            color: 'var(--text)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)',
            padding: '6px 14px',
            fontSize: '12px',
            cursor: 'pointer',
            marginTop: '8px'
          }}
        >
          Thử lại
        </button>
      </div>
    )
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        width: '100%',
        background: '#1a1a1a',
        overflow: 'hidden'
      }}
    >
      {/* 1. Header Toolbar */}
      <div
        style={{
          height: '38px',
          background: 'var(--bg-card)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 12px',
          fontSize: '12px',
          color: 'var(--text)',
          flexShrink: 0
        }}
      >
        {/* Navigation buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            title="Slide trước (Mũi tên trái)"
            disabled={currentSlide <= 1}
            onClick={() => void handlePrev()}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '24px',
              height: '24px',
              borderRadius: 'var(--radius)',
              background: 'transparent',
              border: 'none',
              color: currentSlide <= 1 ? 'var(--text-muted)' : 'var(--text)',
              cursor: currentSlide <= 1 ? 'default' : 'pointer'
            }}
          >
            <ChevronLeft size={16} />
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Slide</span>
            <input
              type="text"
              value={slideInput}
              onChange={(e) => setSlideInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const num = parseInt(slideInput, 10)
                  if (!isNaN(num)) void goToSlide(num)
                }
              }}
              onBlur={() => {
                const num = parseInt(slideInput, 10)
                if (!isNaN(num)) void goToSlide(num)
                else setSlideInput(String(currentSlide))
              }}
              style={{
                width: '32px',
                height: '20px',
                textAlign: 'center',
                background: 'var(--bg-input)',
                border: '1px solid var(--border)',
                borderRadius: '3px',
                color: 'var(--text)',
                fontSize: '11px',
                outline: 'none'
              }}
            />
            <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>/ {slideCount}</span>
          </div>

          <button
            type="button"
            title="Slide kế tiếp (Mũi tên phải)"
            disabled={currentSlide >= slideCount}
            onClick={() => void handleNext()}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '24px',
              height: '24px',
              borderRadius: 'var(--radius)',
              background: 'transparent',
              border: 'none',
              color: currentSlide >= slideCount ? 'var(--text-muted)' : 'var(--text)',
              cursor: currentSlide >= slideCount ? 'default' : 'pointer'
            }}
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Zoom controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <button
            type="button"
            title="Thu nhỏ"
            onClick={() => void handleZoomOut()}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '24px',
              height: '24px',
              borderRadius: 'var(--radius)',
              background: 'transparent',
              border: 'none',
              color: 'var(--text)',
              cursor: 'pointer'
            }}
          >
            <ZoomOut size={14} />
          </button>

          <span style={{ minWidth: '40px', textAlign: 'center', fontSize: '11px' }}>
            {Math.round(scale * 100)}%
          </span>

          <button
            type="button"
            title="Phóng to"
            onClick={() => void handleZoomIn()}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '24px',
              height: '24px',
              borderRadius: 'var(--radius)',
              background: 'transparent',
              border: 'none',
              color: 'var(--text)',
              cursor: 'pointer'
            }}
          >
            <ZoomIn size={14} />
          </button>

          <button
            type="button"
            title="Tỉ lệ chuẩn 100%"
            onClick={() => void handleResetZoom()}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '24px',
              height: '24px',
              borderRadius: 'var(--radius)',
              background: 'transparent',
              border: 'none',
              color: 'var(--text)',
              cursor: 'pointer'
            }}
          >
            <Maximize2 size={13} />
          </button>
        </div>
      </div>

      {/* 2. Main Presentation Area: Sidebar Thumbnails + Center Stage */}
      <div
        ref={containerRef}
        style={{
          flex: 1,
          display: 'flex',
          overflow: 'hidden',
          position: 'relative'
        }}
      >
        {/* Thumbnail strip bên trái */}
        {slideCount > 1 && (
          <div
            style={{
              width: '130px',
              background: '#202020',
              borderRight: '1px solid var(--border)',
              overflowY: 'auto',
              padding: '12px 8px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              flexShrink: 0
            }}
          >
            {Array.from({ length: slideCount }, (_, idx) => {
              const slideNum = idx + 1
              const isSelected = slideNum === currentSlide
              return (
                <div
                  key={slideNum}
                  onClick={() => void goToSlide(slideNum)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '4px',
                    cursor: 'pointer',
                    userSelect: 'none'
                  }}
                >
                  <span
                    style={{
                      fontSize: '10px',
                      color: isSelected ? 'var(--accent)' : '#777777',
                      fontWeight: isSelected ? 600 : 400
                    }}
                  >
                    {slideNum}
                  </span>
                  <div
                    style={{
                      width: '100%',
                      aspectRatio: '16 / 9',
                      background: '#2d2d2d',
                      borderRadius: '3px',
                      border: isSelected ? '2px solid var(--accent)' : '1px solid #3c3c3c',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: isSelected ? 'var(--accent)' : '#888888',
                      fontSize: '11px',
                      fontWeight: 500,
                      boxShadow: isSelected ? '0 0 8px rgba(14, 99, 156, 0.4)' : 'none',
                      transition: 'border 0.15s ease'
                    }}
                  >
                    <Presentation size={14} style={{ opacity: isSelected ? 1 : 0.4 }} />
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Center Presentation Stage */}
        <div
          style={{
            flex: 1,
            overflow: 'auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            background: '#181818'
          }}
        >
          <div
            style={{
              position: 'relative',
              borderRadius: '4px',
              boxShadow: highlightNonce
                ? '0 0 0 3px #ffcc00, 0 0 24px rgba(255, 204, 0, 0.75)'
                : '0 6px 24px rgba(0, 0, 0, 0.65)',
              transition: 'box-shadow 0.3s ease',
              background: '#ffffff',
              lineHeight: 0
            }}
          >
            <canvas
              ref={canvasRef}
              style={{
                display: 'block',
                borderRadius: '4px',
                maxWidth: '100%',
                maxHeight: '100%'
              }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
