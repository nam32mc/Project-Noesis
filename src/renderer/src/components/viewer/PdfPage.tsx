import React, { useRef, useState, useEffect } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import type { Rect } from '@shared/types'
import { SnippingOverlay } from './SnippingOverlay'

interface PdfPageProps {
  doc: pdfjsLib.PDFDocumentProxy
  pageNum: number
  size: { w: number; h: number }
  scale: number
  forceVisible?: boolean
  snipping?: { active: boolean; onCapture: (d: string, normRect: Rect) => void }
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
  const textLayerRef = useRef<HTMLDivElement>(null)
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
    const textLayerEl = textLayerRef.current
    if (!canvas) return

    if (!shouldRender) {
      // Giải phóng bộ nhớ khi ở xa vùng nhìn
      canvas.width = 0
      canvas.height = 0
      if (textLayerEl) textLayerEl.innerHTML = ''
      return
    }

    let cancelled = false
    let task: pdfjsLib.RenderTask | null = null
    let textTask: { promise: Promise<void>; cancel: () => void } | null = null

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

        const renderPromise = task.promise
        let textPromise: Promise<void> = Promise.resolve()

        if (textLayerEl) {
          textLayerEl.innerHTML = ''
          textLayerEl.style.setProperty('--scale-factor', String(scale))
          const textContent = await page.getTextContent()
          if (cancelled) return
          textTask = pdfjsLib.renderTextLayer({
            textContentSource: textContent,
            container: textLayerEl,
            viewport: vp,
            textDivs: []
          })
          textPromise = textTask.promise
        }

        await Promise.all([renderPromise, textPromise])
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
      try {
        textTask?.cancel()
      } catch {
        // ignore cancel error
      }
      if (textLayerEl) {
        textLayerEl.innerHTML = ''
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
        ref={textLayerRef}
        className="textLayer"
        style={{ pointerEvents: snipping?.active ? 'none' : 'auto' }}
      />
      <div
        className="pdf-overlay"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 3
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
