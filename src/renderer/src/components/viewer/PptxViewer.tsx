import React, { useState, useEffect, useRef, useCallback } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Loader2,
  AlertCircle,
  Presentation,
  LayoutList,
  Layers
} from 'lucide-react'
import { init } from 'pptx-preview'
import { ipc } from '../../lib/ipc'
import { useWorkspaceStore } from '../../stores/workspaceStore'

interface SlideMetadata {
  index: number
  title: string
  paragraphs: string[]
  images?: string[]
}

interface PptxViewerProps {
  fileId: string
  active: boolean
}

export const PptxViewer: React.FC<PptxViewerProps> = ({ fileId, active }) => {
  const mountRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const previewerRef = useRef<any>(null)
  const rawBytesRef = useRef<ArrayBuffer | null>(null)
  const hasLoadedRef = useRef<boolean>(false)

  const pendingJump = useWorkspaceStore((s) => s.pendingJump)
  const clearJump = useWorkspaceStore((s) => s.clearJump)

  const [slideCount, setSlideCount] = useState<number>(0)
  const [currentSlide, setCurrentSlide] = useState<number>(1) // 1-based
  const [slideInput, setSlideInput] = useState<string>('1')
  const [scale, setScale] = useState<number>(1.0)
  const [viewMode, setViewMode] = useState<'list' | 'slide'>('list')
  const [slidesMeta, setSlidesMeta] = useState<SlideMetadata[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [highlightedSlide, setHighlightedSlide] = useState<number | null>(null)

  // Nạp metadata tiêu đề và ảnh từ parser
  const loadMetadata = useCallback(async () => {
    try {
      const res = await ipc('file:getPptxSlides', { fileId })
      if (res && Array.isArray(res.slides)) {
        setSlidesMeta(res.slides)
      }
    } catch (err) {
      console.warn('Không thể nạp metadata slide:', err)
    }
  }, [fileId])

  // Nạp và render slide bằng pptx-preview
  const renderPresentation = useCallback(
    async (mode: 'list' | 'slide' = viewMode) => {
      const dom = mountRef.current
      const buffer = rawBytesRef.current
      if (!dom || !buffer) return

      try {
        setLoading(true)
        setError(null)
        dom.innerHTML = ''

        // Chiều rộng slide cơ sở chuẩn 960px
        const baseWidth = 960
        const previewer = init(dom, {
          width: baseWidth,
          mode: mode
        })
        previewerRef.current = previewer

        await previewer.preview(buffer)

        const count = previewer.slideCount || 0
        setSlideCount(count)
        setCurrentSlide(1)
        setSlideInput('1')
      } catch (err) {
        console.error('Lỗi khi render PPTX preview:', err)
        setError(err instanceof Error ? err.message : 'Không thể hiển thị bài thuyết trình PowerPoint')
      } finally {
        setLoading(false)
      }
    },
    [viewMode]
  )

  // Nạp dữ liệu tệp nhị phân lần đầu
  const loadDocument = useCallback(async () => {
    if (hasLoadedRef.current) return
    hasLoadedRef.current = true
    setLoading(true)
    setError(null)

    try {
      void loadMetadata()
      const bytes = await ipc('file:readBinary', { fileId })
      // Tạo ArrayBuffer chuẩn xác từ Uint8Array
      const buffer = (bytes.buffer as ArrayBuffer).slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength
      )
      rawBytesRef.current = buffer

      await renderPresentation(viewMode)
    } catch (err) {
      console.error('Không thể đọc tệp PPTX:', err)
      setError(err instanceof Error ? err.message : 'Lỗi khi đọc tệp trình chiếu')
      setLoading(false)
    }
  }, [fileId, loadMetadata, renderPresentation, viewMode])

  useEffect(() => {
    if (active && !hasLoadedRef.current) {
      void loadDocument()
    }
  }, [active, loadDocument])

  // Chuyển slide
  const goToSlide = useCallback(
    (slideNum: number) => {
      const target = Math.max(1, Math.min(slideNum, slideCount || 999))
      setCurrentSlide(target)
      setSlideInput(String(target))

      if (viewMode === 'list') {
        const targetEl = mountRef.current?.querySelector(`.pptx-preview-slide-wrapper-${target - 1}`)
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
      } else {
        const previewer = previewerRef.current
        if (previewer && typeof previewer.renderSingleSlide === 'function') {
          previewer.renderSingleSlide(target - 1)
        }
      }
    },
    [slideCount, viewMode]
  )

  const handleNext = useCallback(() => {
    if (currentSlide < slideCount) {
      goToSlide(currentSlide + 1)
    }
  }, [currentSlide, slideCount, goToSlide])

  const handlePrev = useCallback(() => {
    if (currentSlide > 1) {
      goToSlide(currentSlide - 1)
    }
  }, [currentSlide, goToSlide])

  // Phím tắt điều hướng mũi tên trái/phải
  useEffect(() => {
    if (!active) return

    const handleKeyDown = (e: KeyboardEvent): void => {
      const tag = (document.activeElement?.tagName || '').toLowerCase()
      if (tag === 'input' || tag === 'textarea') return

      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault()
        handleNext()
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault()
        handlePrev()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [active, handleNext, handlePrev])

  // Lắng nghe cuộn trong mode 'list' để cập nhật slide hiện tại
  useEffect(() => {
    if (viewMode !== 'list' || !containerRef.current) return
    const container = containerRef.current

    const handleScroll = (): void => {
      const slides = mountRef.current?.querySelectorAll<HTMLElement>('.pptx-preview-slide-wrapper')
      if (!slides || slides.length === 0) return

      const containerRect = container.getBoundingClientRect()
      const centerY = containerRect.top + containerRect.height / 3

      let activeIdx = 1
      for (let i = 0; i < slides.length; i++) {
        const rect = slides[i].getBoundingClientRect()
        if (rect.top <= centerY && rect.bottom >= centerY) {
          activeIdx = i + 1
          break
        }
      }

      setCurrentSlide(activeIdx)
      setSlideInput(String(activeIdx))
    }

    container.addEventListener('scroll', handleScroll, { passive: true })
    return () => container.removeEventListener('scroll', handleScroll)
  }, [viewMode])

  // Xử lý pendingJump: trích dẫn nguồn AI [Slide X]
  useEffect(() => {
    if (!active || !rawBytesRef.current) return
    if (!pendingJump || pendingJump.fileId !== fileId) return
    if (pendingJump.locator.kind !== 'pptx') return

    const targetSlide = pendingJump.locator.slide
    goToSlide(targetSlide)
    setHighlightedSlide(targetSlide)

    // Thêm class phát sáng cho slide
    const targetEl = mountRef.current?.querySelector(`.pptx-preview-slide-wrapper-${targetSlide - 1}`)
    if (targetEl) {
      targetEl.classList.add('pptx-slide-highlighted')
    }

    const timer = setTimeout(() => {
      setHighlightedSlide(null)
      if (targetEl) {
        targetEl.classList.remove('pptx-slide-highlighted')
      }
    }, 2800)

    clearJump()
    return () => clearTimeout(timer)
  }, [pendingJump, active, fileId, goToSlide, clearJump])

  // Xử lý chuyển đổi mode hiển thị (List <-> Slide)
  const toggleViewMode = async (): Promise<void> => {
    const nextMode = viewMode === 'list' ? 'slide' : 'list'
    setViewMode(nextMode)
    await renderPresentation(nextMode)
  }

  // Điều chỉnh mức phóng to thu nhỏ
  const handleZoomIn = (): void => {
    setScale((prev) => Math.min(Number((prev + 0.15).toFixed(2)), 2.0))
  }

  const handleZoomOut = (): void => {
    setScale((prev) => Math.max(Number((prev - 0.15).toFixed(2)), 0.5))
  }

  const handleResetZoom = (): void => {
    setScale(1.0)
  }

  if (loading && !rawBytesRef.current) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          gap: '12px',
          color: 'var(--text-muted)',
          background: '#1a1a1a'
        }}
      >
        <Loader2 size={28} className="animate-spin" />
        <span style={{ fontSize: '13px' }}>Đang nạp trình chiếu PowerPoint...</span>
      </div>
    )
  }

  if (error && !rawBytesRef.current) {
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
          textAlign: 'center',
          background: '#1a1a1a'
        }}
      >
        <AlertCircle size={36} />
        <div style={{ fontSize: '14px', fontWeight: 600 }}>Lỗi tải tệp PPTX</div>
        <div style={{ fontSize: '12px', color: 'var(--text-muted)', maxWidth: '420px' }}>{error}</div>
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
            padding: '6px 16px',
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
        background: '#141414',
        overflow: 'hidden'
      }}
    >
      {/* 1. Header Toolbar */}
      <div
        style={{
          height: '40px',
          background: '#252526',
          borderBottom: '1px solid #333333',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 12px',
          fontSize: '12px',
          color: '#cccccc',
          flexShrink: 0,
          userSelect: 'none'
        }}
      >
        {/* Navigation Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            title="Slide trước (Mũi tên trái)"
            disabled={currentSlide <= 1}
            onClick={handlePrev}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '26px',
              height: '26px',
              borderRadius: '3px',
              background: 'transparent',
              border: 'none',
              color: currentSlide <= 1 ? '#666666' : '#cccccc',
              cursor: currentSlide <= 1 ? 'default' : 'pointer'
            }}
          >
            <ChevronLeft size={16} />
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ fontSize: '11px', color: '#888888' }}>Slide</span>
            <input
              type="text"
              value={slideInput}
              onChange={(e) => setSlideInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const num = parseInt(slideInput, 10)
                  if (!isNaN(num)) goToSlide(num)
                }
              }}
              onBlur={() => {
                const num = parseInt(slideInput, 10)
                if (!isNaN(num)) goToSlide(num)
                else setSlideInput(String(currentSlide))
              }}
              style={{
                width: '36px',
                height: '22px',
                textAlign: 'center',
                background: '#1e1e1e',
                border: '1px solid #3c3c3c',
                borderRadius: '3px',
                color: '#ffffff',
                fontSize: '11px',
                outline: 'none'
              }}
            />
            <span style={{ color: '#888888', fontSize: '11px' }}>/ {slideCount || slidesMeta.length || 1}</span>
          </div>

          <button
            type="button"
            title="Slide kế tiếp (Mũi tên phải)"
            disabled={currentSlide >= (slideCount || slidesMeta.length || 1)}
            onClick={handleNext}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '26px',
              height: '26px',
              borderRadius: '3px',
              background: 'transparent',
              border: 'none',
              color: currentSlide >= (slideCount || slidesMeta.length || 1) ? '#666666' : '#cccccc',
              cursor: currentSlide >= (slideCount || slidesMeta.length || 1) ? 'default' : 'pointer'
            }}
          >
            <ChevronRight size={16} />
          </button>

          <div style={{ width: '1px', height: '18px', background: '#3c3c3c', margin: '0 4px' }} />

          {/* Nút chuyển chế độ List / Slide */}
          <button
            type="button"
            onClick={() => void toggleViewMode()}
            title={viewMode === 'list' ? 'Chuyển sang xem từng trang đơn' : 'Chuyển sang cuộn liên tục'}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '3px 8px',
              borderRadius: '3px',
              background: '#1e1e1e',
              border: '1px solid #3c3c3c',
              color: '#cccccc',
              fontSize: '11px',
              cursor: 'pointer'
            }}
          >
            {viewMode === 'list' ? <Layers size={13} /> : <LayoutList size={13} />}
            <span>{viewMode === 'list' ? 'Cuộn liên tục' : 'Trang đơn'}</span>
          </button>
        </div>

        {/* Zoom Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <button
            type="button"
            title="Thu nhỏ"
            onClick={handleZoomOut}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '26px',
              height: '26px',
              borderRadius: '3px',
              background: 'transparent',
              border: 'none',
              color: '#cccccc',
              cursor: 'pointer'
            }}
          >
            <ZoomOut size={14} />
          </button>

          <span style={{ minWidth: '42px', textAlign: 'center', fontSize: '11px', color: '#aaaaaa' }}>
            {Math.round(scale * 100)}%
          </span>

          <button
            type="button"
            title="Phóng to"
            onClick={handleZoomIn}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '26px',
              height: '26px',
              borderRadius: '3px',
              background: 'transparent',
              border: 'none',
              color: '#cccccc',
              cursor: 'pointer'
            }}
          >
            <ZoomIn size={14} />
          </button>

          <button
            type="button"
            title="Cỡ chuẩn 100%"
            onClick={handleResetZoom}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '26px',
              height: '26px',
              borderRadius: '3px',
              background: 'transparent',
              border: 'none',
              color: '#cccccc',
              cursor: 'pointer'
            }}
          >
            <Maximize2 size={13} />
          </button>
        </div>
      </div>

      {/* 2. Workspace: Thumbnail Sidebar + Center Slide Stage */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative' }}>
        {/* Thumbnail Sidebar bên trái */}
        {(slideCount > 1 || slidesMeta.length > 1) && (
          <div
            style={{
              width: '180px',
              background: '#1e1e1e',
              borderRight: '1px solid #2d2d2d',
              overflowY: 'auto',
              padding: '12px 10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              flexShrink: 0,
              userSelect: 'none'
            }}
          >
            {Array.from({ length: slideCount || slidesMeta.length }, (_, idx) => {
              const slideNum = idx + 1
              const isSelected = slideNum === currentSlide
              const meta = slidesMeta[idx]

              return (
                <div
                  key={slideNum}
                  onClick={() => goToSlide(slideNum)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span
                      style={{
                        fontSize: '11px',
                        color: isSelected ? 'var(--accent, #007acc)' : '#777777',
                        fontWeight: isSelected ? 600 : 400
                      }}
                    >
                      {slideNum}
                    </span>
                    {meta?.title && (
                      <span
                        title={meta.title}
                        style={{
                          fontSize: '11px',
                          color: isSelected ? '#ffffff' : '#999999',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          maxWidth: '140px'
                        }}
                      >
                        {meta.title}
                      </span>
                    )}
                  </div>

                  <div
                    style={{
                      width: '100%',
                      aspectRatio: '16 / 9',
                      background: '#282828',
                      borderRadius: '4px',
                      border: isSelected
                        ? '2px solid var(--accent, #007acc)'
                        : highlightedSlide === slideNum
                          ? '2px solid #ffcc00'
                          : '1px solid #3c3c3c',
                      boxShadow: isSelected
                        ? '0 0 10px rgba(0, 122, 204, 0.45)'
                        : highlightedSlide === slideNum
                          ? '0 0 12px rgba(255, 204, 0, 0.6)'
                          : '0 2px 6px rgba(0, 0, 0, 0.3)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                      position: 'relative',
                      transition: 'border 0.2s, box-shadow 0.2s'
                    }}
                  >
                    {meta?.images && meta.images.length > 0 ? (
                      <img
                        src={meta.images[0]}
                        alt={`Slide ${slideNum}`}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <Presentation
                        size={20}
                        style={{
                          color: isSelected ? 'var(--accent, #007acc)' : '#666666',
                          opacity: isSelected ? 1 : 0.6
                        }}
                      />
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Center Presentation Stage */}
        <div
          ref={containerRef}
          className="noesis-pptx-stage"
          style={{
            flex: 1,
            overflow: 'auto',
            background: '#141414',
            position: 'relative'
          }}
        >
          <style>{`
            .noesis-pptx-stage .pptx-preview-wrapper {
              background: transparent !important;
              margin: 0 auto !important;
              padding: 28px 0 !important;
              box-sizing: border-box !important;
              transform-origin: top center;
              transition: transform 0.2s ease;
            }
            .noesis-pptx-stage .pptx-preview-slide-wrapper {
              background: #ffffff !important;
              box-shadow: 0 4px 28px rgba(0, 0, 0, 0.6) !important;
              border-radius: 4px !important;
              margin: 0 auto 28px auto !important;
              position: relative !important;
              transition: box-shadow 0.3s ease, border 0.3s ease !important;
            }
            .noesis-pptx-stage .pptx-slide-highlighted {
              box-shadow: 0 0 0 3px #ffcc00, 0 0 35px rgba(255, 204, 0, 0.85) !important;
            }
            .noesis-pptx-stage .pptx-preview-wrapper-next,
            .noesis-pptx-stage .pptx-preview-wrapper-pre,
            .noesis-pptx-stage .pptx-preview-wrapper-pagination {
              display: none !important;
            }
          `}</style>

          <div
            ref={mountRef}
            style={{
              transform: `scale(${scale})`,
              transformOrigin: 'top center',
              transition: 'transform 0.15s ease'
            }}
          />
        </div>
      </div>
    </div>
  )
}


