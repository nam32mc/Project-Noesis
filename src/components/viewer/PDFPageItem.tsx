import React, { useEffect, useRef, useState } from 'react'
import { SnippingOverlay } from './SnippingOverlay'
import { Loader2 } from 'lucide-react'

interface PDFPageItemProps {
  doc: any
  pageNumber: number
  zoomLevel: number
  defaultDimensions?: { width: number; height: number } | null
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>
}

export const PDFPageItem: React.FC<PDFPageItemProps> = ({
  doc,
  pageNumber,
  zoomLevel,
  defaultDimensions,
  scrollContainerRef
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const renderTaskRef = useRef<any>(null)
  const activePromiseRef = useRef<Promise<any> | null>(null)
  const renderIdRef = useRef<number>(0)

  const [page, setPage] = useState<any>(null)
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(
    defaultDimensions || null
  )
  const [isRendered, setIsRendered] = useState<boolean>(false)
  // Pages 1-3 near viewport immediately by default to guarantee instant top page display
  const [isNearViewport, setIsNearViewport] = useState<boolean>(pageNumber <= 3)

  // Sync dimensions when zoomLevel or defaultDimensions change
  useEffect(() => {
    if (defaultDimensions) {
      setDimensions(defaultDimensions)
    }
  }, [defaultDimensions])

  // IntersectionObserver to lazy load canvas when page approaches viewport
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsNearViewport(true)
          }
        }
      },
      {
        root: scrollContainerRef?.current || null,
        rootMargin: '600px 0px 600px 0px',
        threshold: 0
      }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [scrollContainerRef])

  // Render Page onto Canvas safely without concurrent collision
  useEffect(() => {
    if (!isNearViewport) return

    let isCancelled = false
    const currentRenderId = ++renderIdRef.current

    async function draw() {
      try {
        let p = page
        if (!p) {
          p = await doc.getPage(pageNumber)
          if (isCancelled || currentRenderId !== renderIdRef.current) return
          setPage(p)
        }

        const canvas = canvasRef.current
        if (!canvas || isCancelled) return
        const ctx = canvas.getContext('2d')
        if (!ctx) return

        // Cancel previous active render task if any, and wait for cancellation
        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel()
          } catch {
            // expected on cancel
          }
          if (activePromiseRef.current) {
            try {
              await activePromiseRef.current
            } catch {
              // expected on cancel
            }
          }
        }

        if (isCancelled || currentRenderId !== renderIdRef.current) return

        const dpr = window.devicePixelRatio || 1
        const scale = (zoomLevel / 100) * dpr
        const viewport = p.getViewport({ scale })
        const cssWidth = Math.floor(viewport.width / dpr)
        const cssHeight = Math.floor(viewport.height / dpr)

        setDimensions({ width: cssWidth, height: cssHeight })

        canvas.width = Math.floor(viewport.width)
        canvas.height = Math.floor(viewport.height)
        canvas.style.width = `${cssWidth}px`
        canvas.style.height = `${cssHeight}px`
        canvas.style.backgroundColor = '#ffffff'

        // Fill pure white paper background
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)

        const renderContext = {
          canvasContext: ctx,
          viewport,
          background: 'rgb(255, 255, 255)'
        }

        const task = p.render(renderContext)
        renderTaskRef.current = task
        activePromiseRef.current = task.promise

        await task.promise

        if (!isCancelled && currentRenderId === renderIdRef.current) {
          setIsRendered(true)
        }
      } catch (err: any) {
        if (err?.name !== 'RenderingCancelledException') {
          console.error(`[PDFPageItem] Render error page ${pageNumber}:`, err)
        }
      } finally {
        if (currentRenderId === renderIdRef.current) {
          renderTaskRef.current = null
          activePromiseRef.current = null
        }
      }
    }

    draw()

    return () => {
      isCancelled = true
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel()
        } catch {
          // ignore
        }
      }
    }
  }, [doc, page, isNearViewport, zoomLevel, pageNumber])

  return (
    <div
      id={`pdf-page-${pageNumber}`}
      ref={containerRef}
      className="pdf-page-wrapper"
      style={{
        minWidth: dimensions ? `${dimensions.width}px` : 400,
        minHeight: dimensions ? `${dimensions.height + 28}px` : 600
      }}
    >
      <div
        className="pdf-page-card"
        style={{
          width: dimensions ? `${dimensions.width}px` : 'auto',
          height: dimensions ? `${dimensions.height}px` : 'auto'
        }}
      >
        <canvas ref={canvasRef} className="pdf-page-canvas" />

        {/* Loading spinner placeholder until canvas is rendered */}
        {!isRendered && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#ffffff',
              gap: 8
            }}
          >
            <Loader2 size={24} className="spin-icon" color="#8b5cf6" />
            <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Trang {pageNumber}</span>
          </div>
        )}

        {/* Visual Snipping Tool on this page */}
        <SnippingOverlay canvasRef={canvasRef} />
      </div>

      <div className="pdf-page-footer-badge">
        <span>Trang {pageNumber}</span>
      </div>
    </div>
  )
}
