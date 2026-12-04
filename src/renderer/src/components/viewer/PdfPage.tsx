import React, { useRef, useState, useEffect } from 'react'
import type * as pdfjsLib from 'pdfjs-dist'
import { SnippingOverlay } from './SnippingOverlay'

interface PdfPageProps {
  doc: pdfjsLib.PDFDocumentProxy
  pageNum: number
  size: { w: number; h: number }
  scale: number
  forceVisible?: boolean
  snipping?: { active: boolean; onCapture: (d: string) => void }
  children?: React.ReactNode
}

export const PdfPage: React.FC<PdfPageProps> = ({
  doc,
  pageNum,
  size,
  scale,
  forceVisible = false,
  snipping,
  children
}) => {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [visible, setVisible] = useState(false)
  const shouldRender = visible || forceVisible

  // Ảo hóa: chỉ vẽ khi trong hoặc gần vùng nhìn (rootMargin 1200px)
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return

    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      rootMargin: '1200px 0px'
    })

    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    if (!shouldRender) {
      // Giải phóng bộ nhớ khi ở xa vùng nhìn
      canvas.width = 0
      canvas.height = 0
      return
    }

    let cancelled = false
    let task: pdfjsLib.RenderTask | null = null

    void (async () => {
      try {
        const page = await doc.getPage(pageNum)
        if (cancelled) return

        const vp = page.getViewport({ scale })
        const ratio = window.devicePixelRatio || 1

        canvas.width = Math.floor(vp.width * ratio)
        canvas.height = Math.floor(vp.height * ratio)
        canvas.style.width = `${vp.width}px`
        canvas.style.height = `${vp.height}px`

        const ctx = canvas.getContext('2d')
        if (!ctx) return

        task = page.render({
          canvasContext: ctx,
          viewport: vp,
          transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : undefined
        })

        await task.promise
      } catch {
        // Bỏ qua lỗi huỷ render khi người dùng zoom/đổi scale liên tục
      }
    })()

    return () => {
      cancelled = true
      try {
        task?.cancel()
      } catch {
        // ignore cancel error
      }
    }
  }, [shouldRender, doc, pageNum, scale])

  return (
    <div
      ref={wrapRef}
      className="pdf-page"
      data-page={pageNum}
      style={{
        width: size.w * scale,
        height: size.h * scale,
        position: 'relative',
        backgroundColor: '#ffffff',
        boxShadow: '0 2px 10px rgba(0, 0, 0, 0.4)',
        flexShrink: 0
      }}
    >
      <canvas ref={canvasRef} style={{ display: 'block' }} />
      <div
        className="pdf-overlay"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none'
        }}
      >
        {children}
        {snipping && (
          <SnippingOverlay
            active={snipping.active}
            getCanvas={() => canvasRef.current}
            onCapture={snipping.onCapture}
          />
        )}
      </div>
    </div>
  )
}
