import React, { useRef, useState } from 'react'
import { cropCanvas } from '../../lib/crop'

interface Props {
  active: boolean
  getCanvas: () => HTMLCanvasElement | null
  onCapture: (dataUrl: string) => void
}

export function SnippingOverlay({
  active,
  getCanvas,
  onCapture
}: Props): React.ReactElement | null {
  const ref = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null)

  if (!active) return null

  const at = (e: React.PointerEvent): { x: number; y: number } => {
    const el = ref.current
    if (!el) return { x: 0, y: 0 }
    const r = el.getBoundingClientRect()
    return {
      x: Math.min(Math.max(e.clientX - r.left, 0), r.width),
      y: Math.min(Math.max(e.clientY - r.top, 0), r.height)
    }
  }

  const rect = drag
    ? {
        x: Math.min(drag.x0, drag.x1),
        y: Math.min(drag.y0, drag.y1),
        w: Math.abs(drag.x1 - drag.x0),
        h: Math.abs(drag.y1 - drag.y0)
      }
    : null

  return (
    <div
      ref={ref}
      className="snip-overlay"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        const p = at(e)
        setDrag({ x0: p.x, y0: p.y, x1: p.x, y1: p.y })
      }}
      onPointerMove={(e) => {
        if (drag) {
          const p = at(e)
          setDrag({ ...drag, x1: p.x, y1: p.y })
        }
      }}
      onPointerUp={() => {
        if (!ref.current) return
        const box = ref.current.getBoundingClientRect()
        const c = getCanvas()
        if (rect && c && rect.w >= 20 && rect.h >= 20) {
          onCapture(cropCanvas(c, rect, box.width, box.height))
        }
        setDrag(null)
      }}
    >
      {rect && (
        <div
          className="snip-rect"
          style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
        />
      )}
    </div>
  )
}
