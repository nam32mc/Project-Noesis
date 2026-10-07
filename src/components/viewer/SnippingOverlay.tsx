import React, { useState, useRef, useEffect, useCallback } from 'react'
import { useWorkspaceStore } from '../../store/workspaceStore'

interface SnippingOverlayProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>
}

interface Rect {
  startX: number
  startY: number
  currentX: number
  currentY: number
}

export const SnippingOverlay: React.FC<SnippingOverlayProps> = ({ canvasRef }) => {
  const isSnapshotActive = useWorkspaceStore((state) => state.isSnapshotActive)
  const setIsSnapshotActive = useWorkspaceStore((state) => state.setIsSnapshotActive)
  const setSnapshotImage = useWorkspaceStore((state) => state.setSnapshotImage)

  const [isDrawing, setIsDrawing] = useState<boolean>(false)
  const [rect, setRect] = useState<Rect | null>(null)
  const overlayRef = useRef<HTMLDivElement>(null)

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!isSnapshotActive || e.button !== 0) return
    const overlay = overlayRef.current
    if (!overlay) return

    const bounds = overlay.getBoundingClientRect()
    const x = e.clientX - bounds.left
    const y = e.clientY - bounds.top

    setIsDrawing(true)
    setRect({ startX: x, startY: y, currentX: x, currentY: y })
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDrawing || !rect || !overlayRef.current) return

    const bounds = overlayRef.current.getBoundingClientRect()
    const x = Math.max(0, Math.min(bounds.width, e.clientX - bounds.left))
    const y = Math.max(0, Math.min(bounds.height, e.clientY - bounds.top))

    setRect((prev) => (prev ? { ...prev, currentX: x, currentY: y } : null))
  }

  const handleMouseUp = useCallback(() => {
    if (!isDrawing || !rect || !canvasRef.current || !overlayRef.current) {
      setIsDrawing(false)
      setRect(null)
      return
    }

    setIsDrawing(false)

    const x = Math.min(rect.startX, rect.currentX)
    const y = Math.min(rect.startY, rect.currentY)
    const w = Math.abs(rect.currentX - rect.startX)
    const h = Math.abs(rect.currentY - rect.startY)

    // Minimum 15x15 px to avoid accidental clicks
    if (w < 15 || h < 15) {
      setRect(null)
      return
    }

    try {
      const sourceCanvas = canvasRef.current
      const overlayBounds = overlayRef.current.getBoundingClientRect()

      // Ratio between actual canvas pixel dimensions and rendered overlay CSS dimensions
      const scaleX = sourceCanvas.width / overlayBounds.width
      const scaleY = sourceCanvas.height / overlayBounds.height

      const cropX = Math.round(x * scaleX)
      const cropY = Math.round(y * scaleY)
      const cropW = Math.round(w * scaleX)
      const cropH = Math.round(h * scaleY)

      const offscreen = document.createElement('canvas')
      offscreen.width = cropW
      offscreen.height = cropH
      const ctx = offscreen.getContext('2d')

      if (ctx) {
        ctx.drawImage(sourceCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH)

        const dataUrl = offscreen.toDataURL('image/png')
        setSnapshotImage(dataUrl)
        setIsSnapshotActive(false)
        console.log(`[Snapshot] Cropped snapshot ${cropW}x${cropH}px ready for Gemini Vision.`)
      }
    } catch (err) {
      console.error('[Snapshot] Error cropping canvas region:', err)
    } finally {
      setRect(null)
    }
  }, [isDrawing, rect, canvasRef, setSnapshotImage, setIsSnapshotActive])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isSnapshotActive) {
        setIsSnapshotActive(false)
        setIsDrawing(false)
        setRect(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isSnapshotActive, setIsSnapshotActive])

  if (!isSnapshotActive) return null

  const left = rect ? Math.min(rect.startX, rect.currentX) : 0
  const top = rect ? Math.min(rect.startY, rect.currentY) : 0
  const width = rect ? Math.abs(rect.currentX - rect.startX) : 0
  const height = rect ? Math.abs(rect.currentY - rect.startY) : 0

  return (
    <div
      ref={overlayRef}
      className="snipping-overlay"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      {rect && width > 0 && height > 0 && (
        <div
          className="snipping-box"
          style={{
            left: `${left}px`,
            top: `${top}px`,
            width: `${width}px`,
            height: `${height}px`
          }}
        >
          <span className="snipping-badge">
            {Math.round(width)} × {Math.round(height)} px
          </span>
        </div>
      )}
    </div>
  )
}
