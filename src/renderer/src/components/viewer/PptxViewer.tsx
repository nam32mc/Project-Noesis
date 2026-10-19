import React, { useState, useEffect, useRef, useCallback } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Loader2,
  AlertCircle
} from 'lucide-react'
import { PPTXViewer } from 'pptxviewjs'
import { ipc } from '../../lib/ipc'
import { useWorkspaceStore } from '../../stores/workspaceStore'

const THUMB_WIDTH = 192
const THUMB_HEIGHT = 108
const SIDER_WIDTH = 200
const MIN_ZOOM = 0.5
const MAX_ZOOM = 3.0

async function waitForCanvasContainer(wrap: HTMLElement): Promise<{ width: number; height: number }> {
  for (let i = 0; i < 60; i++) {
    const width = wrap.clientWidth
    const height = wrap.clientHeight
    if (width > 0 && height > 0) {
      return { width, height }
    }
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
  }
  return { width: wrap.clientWidth, height: wrap.clientHeight }
}

function applyCanvasSize(canvas: HTMLCanvasElement, width: number, height: number): void {
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
}

function getStageTransform(zoom: number, pan: { x: number; y: number }): string | undefined {
  if (zoom === 1 && pan.x === 0 && pan.y === 0) {
    return undefined
  }
  return `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`
}

async function generateThumbnails(viewer: PPTXViewer, count: number): Promise<string[]> {
  const offscreen = document.createElement('canvas')
  offscreen.width = THUMB_WIDTH
  offscreen.height = THUMB_HEIGHT
  const urls: string[] = []
  for (let i = 0; i < count; i++) {
    try {
      await viewer.renderSlide(i, offscreen)
      urls.push(offscreen.toDataURL('image/jpeg', 0.85))
    } catch {
      urls.push('')
    }
  }
  return urls
}

interface PptxViewerProps {
  fileId: string
  active: boolean
}

export const PptxViewer: React.FC<PptxViewerProps> = ({ fileId, active }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const canvasWrapRef = useRef<HTMLDivElement>(null)
  const mainPanelRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<PPTXViewer | null>(null)
  const thumbRefs = useRef<(HTMLDivElement | null)[]>([])
  const wheelNavLockRef = useRef<number>(0)
  const hasLoadedRef = useRef<boolean>(false)

  const pendingJump = useWorkspaceStore((s) => s.pendingJump)
  const clearJump = useWorkspaceStore((s) => s.clearJump)

  const [loading, setLoading] = useState<boolean>(true)
  const [thumbsLoading, setThumbsLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [currentIndex, setCurrentIndex] = useState<number>(0) // 0-based
  const [slideCount, setSlideCount] = useState<number>(0)
  const [thumbnails, setThumbnails] = useState<string[]>([])
  const [slideInput, setSlideInput] = useState<string>('1')
  const [zoom, setZoom] = useState<number>(1)
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [highlightNonce, setHighlightNonce] = useState<number | null>(null)

  // Chuyển và render slide theo index (0-based)
  const selectSlide = useCallback(async (index: number) => {
    const viewer = viewerRef.current
    const canvas = canvasRef.current
    const wrap = canvasWrapRef.current
    if (!viewer || !canvas || !wrap || index < 0 || index >= viewer.getSlideCount()) {
      return
    }
    applyCanvasSize(canvas, wrap.clientWidth, wrap.clientHeight)
    await viewer.goToSlide(index, canvas)
    await viewer.render(canvas)
    setCurrentIndex(index)
    setSlideInput(String(index + 1))
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }, [])

  // Nạp presentation
  const loadPresentation = useCallback(async () => {
    if (hasLoadedRef.current) return
    hasLoadedRef.current = true
    setLoading(true)
    setError(null)
    setThumbnails([])
    setCurrentIndex(0)
    setSlideCount(0)

    try {
      const bytes = await ipc('file:readBinary', { fileId })
      const buffer = (bytes.buffer as ArrayBuffer).slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)

      const wrap = canvasWrapRef.current
      const canvas = canvasRef.current
      if (!wrap || !canvas) {
        throw new Error('Canvas container chưa sẵn sàng')
      }

      await waitForCanvasContainer(wrap)
      applyCanvasSize(canvas, wrap.clientWidth, wrap.clientHeight)

      const viewer = new PPTXViewer({
        canvas,
        slideSizeMode: 'fit',
        backgroundColor: '#ffffff'
      })
      await viewer.loadFile(buffer)
      await viewer.render(canvas)

      const count = viewer.getSlideCount()
      const activeIndex = viewer.getCurrentSlideIndex()
      viewerRef.current = viewer
      setSlideCount(count)
      setCurrentIndex(activeIndex)
      setSlideInput(String(activeIndex + 1))

      // Tắt màn hình loading ngay khi slide chính render xong!
      setLoading(false)

      // Sinh thumbnails chạy ngầm bằng offscreen canvas (không chặn UI)
      setThumbsLoading(true)
      generateThumbnails(viewer, count)
        .then((urls) => {
          setThumbnails(urls)
          setThumbsLoading(false)
        })
        .catch((err) => {
          console.warn('Lỗi sinh thumbnail:', err)
          setThumbsLoading(false)
        })
    } catch (err) {
      console.error('Lỗi khi nạp slide:', err)
      setError(err instanceof Error ? err.message : 'Không thể tải tệp trình chiếu')
      setLoading(false)
    }
  }, [fileId])

  useEffect(() => {
    if (active && !hasLoadedRef.current) {
      void loadPresentation()
    } else if (active && viewerRef.current && canvasRef.current && canvasWrapRef.current) {
      // Khi tab trở lại active, đảm bảo kích thước canvas chuẩn xác
      const wrap = canvasWrapRef.current
      const canvas = canvasRef.current
      if (wrap.clientWidth > 0 && wrap.clientHeight > 0) {
        applyCanvasSize(canvas, wrap.clientWidth, wrap.clientHeight)
        void viewerRef.current.render(canvas)
      }
    }
  }, [active, loadPresentation])

  // Tự động cuộn thumbnail active vào tầm nhìn
  useEffect(() => {
    thumbRefs.current[currentIndex]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [currentIndex, thumbnails])

  // Lắng nghe resize container để rerender canvas
  useEffect(() => {
    const wrap = canvasWrapRef.current
    if (!wrap) return

    let timeout: ReturnType<typeof setTimeout>
    const observer = new ResizeObserver(() => {
      clearTimeout(timeout)
      timeout = setTimeout(() => {
        const viewer = viewerRef.current
        const canvas = canvasRef.current
        if (viewer && canvas && wrap.clientWidth > 0 && wrap.clientHeight > 0) {
          applyCanvasSize(canvas, wrap.clientWidth, wrap.clientHeight)
          void viewer.render(canvas)
        }
      }, 100)
    })
    observer.observe(wrap)
    return () => {
      clearTimeout(timeout)
      observer.disconnect()
    }
  }, [])

  // Điều hướng bằng lăn chuột (Wheel Navigation) giống VS Code Office Viewer
  useEffect(() => {
    const el = mainPanelRef.current
    if (!el) return

    const onWheel = (e: WheelEvent): void => {
      if (loading) return
      const viewer = viewerRef.current
      if (!viewer) return

      // Ctrl + Wheel -> Phóng to / Thu nhỏ
      if (e.ctrlKey) {
        e.preventDefault()
        const factor = Math.pow(1.004, -e.deltaY)
        setZoom((prev) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, prev * factor)))
        return
      }

      // Wheel thường -> Chuyển slide
      e.preventDefault()
      const now = Date.now()
      if (now - wheelNavLockRef.current < 250) return
      wheelNavLockRef.current = now

      const current = viewer.getCurrentSlideIndex()
      if (e.deltaY > 0) {
        void selectSlide(Math.min(current + 1, viewer.getSlideCount() - 1))
      } else if (e.deltaY < 0) {
        void selectSlide(Math.max(current - 1, 0))
      }
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [loading, selectSlide])

  // Phím tắt bàn phím
  useEffect(() => {
    if (!active) return

    const onKeyDown = async (e: KeyboardEvent): Promise<void> => {
      const tag = (document.activeElement?.tagName || '').toLowerCase()
      if (tag === 'input' || tag === 'textarea') return

      const viewer = viewerRef.current
      if (!viewer || loading) return

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault()
        const next = Math.min(viewer.getCurrentSlideIndex() + 1, viewer.getSlideCount() - 1)
        await selectSlide(next)
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault()
        const prev = Math.max(viewer.getCurrentSlideIndex() - 1, 0)
        await selectSlide(prev)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [active, loading, selectSlide])

  // Xử lý pendingJump: click trích dẫn nguồn AI [Slide X]
  useEffect(() => {
    if (!active || !viewerRef.current || slideCount === 0) return
    if (!pendingJump || pendingJump.fileId !== fileId) return
    if (pendingJump.locator.kind !== 'pptx') return

    const targetSlide = pendingJump.locator.slide
    void selectSlide(targetSlide - 1)
    setHighlightNonce(pendingJump.nonce)

    const timer = setTimeout(() => {
      setHighlightNonce(null)
    }, 2800)

    clearJump()
    return () => clearTimeout(timer)
  }, [pendingJump, active, slideCount, fileId, selectSlide, clearJump])

  // Điều khiển Zoom
  const handleZoomIn = (): void => {
    setZoom((prev) => Math.min(Number((prev + 0.15).toFixed(2)), MAX_ZOOM))
  }

  const handleZoomOut = (): void => {
    setZoom((prev) => {
      const next = Math.max(Number((prev - 0.15).toFixed(2)), MIN_ZOOM)
      if (next <= 1) setPan({ x: 0, y: 0 })
      return next
    })
  }

  const handleResetZoom = (): void => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }

  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        width: '100%',
        background: '#181818',
        overflow: 'hidden'
      }}
    >
      {/* 1. Loading Overlay (Không bao giờ unmount Canvas) */}
      {loading && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 100,
            background: 'rgba(24, 24, 24, 0.95)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px'
          }}
        >
          <Loader2 size={32} className="animate-spin" style={{ color: 'var(--accent, #007acc)' }} />
          <span style={{ fontSize: '13px', color: '#cccccc' }}>Đang nạp trình chiếu PowerPoint...</span>
        </div>
      )}

      {/* 2. Error Overlay */}
      {error && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 100,
            background: '#181818',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            gap: '12px'
          }}
        >
          <AlertCircle size={36} color="var(--danger, #ff4d4f)" />
          <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--danger, #ff4d4f)' }}>
            Lỗi tải tệp PPTX
          </div>
          <div style={{ fontSize: '12px', color: '#888888', maxWidth: '420px', textAlign: 'center' }}>
            {error}
          </div>
          <button
            type="button"
            onClick={() => {
              hasLoadedRef.current = false
              void loadPresentation()
            }}
            style={{
              background: 'var(--bg-card, #252526)',
              color: '#ffffff',
              border: '1px solid #3c3c3c',
              borderRadius: '4px',
              padding: '6px 16px',
              fontSize: '12px',
              cursor: 'pointer',
              marginTop: '8px'
            }}
          >
            Thử lại
          </button>
        </div>
      )}

      {/* 3. Header Toolbar */}
      <div
        style={{
          height: '38px',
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
        {/* Navigation */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            title="Slide trước (Mũi tên trái)"
            disabled={currentIndex <= 0}
            onClick={() => void selectSlide(currentIndex - 1)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '26px',
              height: '26px',
              borderRadius: '3px',
              background: 'transparent',
              border: 'none',
              color: currentIndex <= 0 ? '#666666' : '#cccccc',
              cursor: currentIndex <= 0 ? 'default' : 'pointer'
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
                  if (!isNaN(num)) void selectSlide(num - 1)
                }
              }}
              onBlur={() => {
                const num = parseInt(slideInput, 10)
                if (!isNaN(num)) void selectSlide(num - 1)
                else setSlideInput(String(currentIndex + 1))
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
            <span style={{ color: '#888888', fontSize: '11px' }}>/ {slideCount || 1}</span>
          </div>

          <button
            type="button"
            title="Slide kế tiếp (Mũi tên phải)"
            disabled={currentIndex >= slideCount - 1}
            onClick={() => void selectSlide(currentIndex + 1)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '26px',
              height: '26px',
              borderRadius: '3px',
              background: 'transparent',
              border: 'none',
              color: currentIndex >= slideCount - 1 ? '#666666' : '#cccccc',
              cursor: currentIndex >= slideCount - 1 ? 'default' : 'pointer'
            }}
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Zoom */}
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
            {Math.round(zoom * 100)}%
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
            title="Kích thước 100%"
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

      {/* 4. Main Workspace: Sider Thumbnails + Center Canvas */}
      <div style={{ flex: 1, display: 'flex', minHeight: 0, overflow: 'hidden' }}>
        {/* Thumbnails Sidebar */}
        {slideCount > 1 && (
          <div
            style={{
              width: `${SIDER_WIDTH}px`,
              background: '#252526',
              borderRight: '1px solid #333333',
              display: 'flex',
              flexDirection: 'column',
              flexShrink: 0,
              overflow: 'hidden'
            }}
          >
            <div
              style={{
                padding: '8px 12px',
                fontSize: '11px',
                color: '#888888',
                borderBottom: '1px solid #333333',
                background: '#1e1e1e',
                flexShrink: 0
              }}
            >
              {slideCount} slides {thumbsLoading && '· đang tải…'}
            </div>

            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: '10px 8px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}
            >
              {thumbnails.map((url, idx) => {
                const isActive = idx === currentIndex
                return (
                  <div
                    key={idx}
                    ref={(el) => {
                      thumbRefs.current[idx] = el
                    }}
                    onClick={() => void selectSlide(idx)}
                    style={{
                      position: 'relative',
                      padding: '4px',
                      borderRadius: '4px',
                      background: '#1e1e1e',
                      border: isActive ? '2px solid var(--accent, #007acc)' : '2px solid transparent',
                      boxShadow: isActive ? '0 0 10px rgba(0, 122, 204, 0.5)' : 'none',
                      cursor: 'pointer',
                      transition: 'border-color 0.15s, box-shadow 0.15s'
                    }}
                  >
                    {url ? (
                      <img
                        src={url}
                        alt={`Slide ${idx + 1}`}
                        draggable={false}
                        style={{
                          display: 'block',
                          width: '100%',
                          aspectRatio: '16 / 9',
                          objectFit: 'contain',
                          background: '#ffffff',
                          borderRadius: '2px'
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '100%',
                          aspectRatio: '16 / 9',
                          background: '#2d2d2d',
                          borderRadius: '2px'
                        }}
                      />
                    )}
                    <span
                      style={{
                        position: 'absolute',
                        left: '8px',
                        bottom: '8px',
                        minWidth: '18px',
                        padding: '0 4px',
                        fontSize: '10px',
                        lineHeight: '16px',
                        textAlign: 'center',
                        color: '#ffffff',
                        background: 'rgba(0, 0, 0, 0.65)',
                        borderRadius: '2px'
                      }}
                    >
                      {idx + 1}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Center Presentation Canvas Stage */}
        <div
          ref={mainPanelRef}
          style={{
            flex: 1,
            position: 'relative',
            overflow: 'hidden',
            background: '#181818',
            userSelect: 'none'
          }}
        >
          <div
            ref={canvasWrapRef}
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden'
            }}
          >
            <div
              style={{
                transform: getStageTransform(zoom, pan),
                transformOrigin: 'center center',
                flexShrink: 0,
                willChange: 'transform',
                boxShadow: highlightNonce
                  ? '0 0 0 3px #ffcc00, 0 0 30px rgba(255, 204, 0, 0.85)'
                  : '0 4px 28px rgba(0, 0, 0, 0.65)',
                transition: 'box-shadow 0.3s ease',
                borderRadius: '4px'
              }}
            >
              <canvas
                ref={canvasRef}
                id="ppt-canvas"
                style={{
                  display: 'block',
                  background: '#ffffff',
                  borderRadius: '4px'
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
