import React, { useState, useEffect, useRef, useCallback } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.js?url'
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  Crop,
  Loader2,
  AlertCircle
} from 'lucide-react'
import { ipc } from '../../lib/ipc'
import { PdfPage } from './PdfPage'
import { BBoxOverlay } from './BBoxOverlay'
import { useWorkspaceStore } from '../../stores/workspaceStore'
import type { Rect } from '@shared/types'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

interface PDFViewerProps {
  fileId: string
  active: boolean
}

export const PDFViewer: React.FC<PDFViewerProps> = ({ fileId, active }) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const pendingJump = useWorkspaceStore((s) => s.pendingJump)
  const clearJump = useWorkspaceStore((s) => s.clearJump)

  const [doc, setDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [sizes, setSizes] = useState<{ w: number; h: number }[]>([])
  const [scale, setScale] = useState<number>(1.0)
  const [currentPage, setCurrentPage] = useState<number>(1)
  const [pageInput, setPageInput] = useState<string>('1')
  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [highlight, setHighlight] = useState<{
    nonce: number
    pages: { page: number; rects: Rect[] }[]
  } | null>(null)
  const hasLoadedRef = useRef<boolean>(false)

  // Nạp tài liệu khi tab active lần đầu
  const loadDocument = useCallback(async () => {
    if (hasLoadedRef.current) return
    hasLoadedRef.current = true
    setLoading(true)
    setError(null)

    try {
      const bytes = await ipc('file:readBinary', { fileId })
      // Copy buffer vì pdf.js có thể chuyển quyền sở hữu buffer
      const buffer = bytes.slice().buffer
      const loadedDoc = await pdfjsLib.getDocument({ data: buffer }).promise

      const pageSizes = await Promise.all(
        Array.from({ length: loadedDoc.numPages }, async (_, i) => {
          const page = await loadedDoc.getPage(i + 1)
          const viewport = page.getViewport({ scale: 1 })
          return { w: viewport.width, h: viewport.height }
        })
      )

      setDoc(loadedDoc)
      setSizes(pageSizes)

      // Tự động vừa chiều rộng container lần đầu
      if (containerRef.current && pageSizes.length > 0) {
        const containerWidth = containerRef.current.clientWidth
        if (containerWidth > 64) {
          const initialScale = Math.min(Math.max((containerWidth - 48) / pageSizes[0].w, 0.5), 2.5)
          setScale(Number(initialScale.toFixed(2)))
        }
      }
    } catch (err) {
      console.error('Failed to load PDF document:', err)
      setError(err instanceof Error ? err.message : 'Không thể tải tệp PDF')
    } finally {
      setLoading(false)
    }
  }, [fileId])

  useEffect(() => {
    if (active && !hasLoadedRef.current) {
      loadDocument()
    }
  }, [active, loadDocument])

  const scrollToPage = useCallback((pageNum: number) => {
    if (!scrollRef.current) return
    const target = scrollRef.current.querySelector(`[data-page="${pageNum}"]`) as HTMLElement | null
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
      setCurrentPage(pageNum)
      setPageInput(String(pageNum))
    }
  }, [])

  // Xử lý pendingJump: cuộn tới trang và vị trí bounding box, kích hoạt overlay
  useEffect(() => {
    if (!active || !doc || sizes.length === 0) return
    if (!pendingJump || pendingJump.fileId !== fileId) return
    if (pendingJump.locator.kind !== 'pdf') return

    const { pages } = pendingJump.locator
    const first = pages[0]
    const jumpNonce = pendingJump.nonce

    if (first) {
      scrollToPage(first.page)

      const timer = setTimeout(() => {
        const pageEl = scrollRef.current?.querySelector(
          `[data-page="${first.page}"]`
        ) as HTMLElement | null
        if (pageEl && first.rects.length > 0 && scrollRef.current) {
          const firstRect = first.rects[0]
          const targetY = pageEl.offsetTop + firstRect.y * pageEl.offsetHeight - 80
          scrollRef.current.scrollTo({
            top: Math.max(0, targetY),
            behavior: 'smooth'
          })
        }
        setHighlight({
          nonce: jumpNonce,
          pages
        })
      }, 70)

      clearJump()
      return () => clearTimeout(timer)
    }

    clearJump()
    return undefined
  }, [pendingJump, doc, sizes, active, fileId, scrollToPage, clearJump])

  const handleZoom = (delta: number): void => {
    setScale((prev) => {
      const next = Math.round((prev + delta) * 100) / 100
      return Math.min(Math.max(next, 0.5), 3.0)
    })
  }

  const handleFitWidth = (): void => {
    if (!containerRef.current || sizes.length === 0) return
    const containerWidth = containerRef.current.clientWidth
    const nextScale = Math.min(Math.max((containerWidth - 48) / sizes[0].w, 0.5), 3.0)
    setScale(Number(nextScale.toFixed(2)))
  }

  const handlePageInputChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    setPageInput(e.target.value)
  }

  const handlePageInputSubmit = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter' && doc) {
      const val = parseInt(pageInput, 10)
      if (!isNaN(val) && val >= 1 && val <= doc.numPages) {
        scrollToPage(val)
      } else {
        setPageInput(String(currentPage))
      }
    }
  }

  // Theo dõi trang đang nhìn thấy để cập nhật thanh số trang
  useEffect(() => {
    const scrollEl = scrollRef.current
    if (!scrollEl || !doc) return

    let timer: NodeJS.Timeout
    const handleScroll = (): void => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        const pages = scrollEl.querySelectorAll<HTMLElement>('.pdf-page')
        const scrollRect = scrollEl.getBoundingClientRect()
        let bestPage = currentPage
        let minDistance = Infinity

        pages.forEach((pageEl) => {
          const rect = pageEl.getBoundingClientRect()
          const dist = Math.abs(rect.top - scrollRect.top)
          if (dist < minDistance) {
            minDistance = dist
            const pageNum = parseInt(pageEl.getAttribute('data-page') || '1', 10)
            bestPage = pageNum
          }
        })

        if (bestPage !== currentPage) {
          setCurrentPage(bestPage)
          setPageInput(String(bestPage))
        }
      }, 80)
    }

    scrollEl.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      clearTimeout(timer)
      scrollEl.removeEventListener('scroll', handleScroll)
    }
  }, [doc, currentPage])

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
        <span style={{ fontSize: '12px' }}>Đang nạp tài liệu PDF...</span>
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
        <div style={{ fontSize: '13px', fontWeight: 500 }}>Lỗi tải PDF</div>
        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{error}</div>
        <button
          type="button"
          onClick={() => {
            hasLoadedRef.current = false
            loadDocument()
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

  if (!doc) {
    return null
  }

  return (
    <div
      ref={containerRef}
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: '#202020',
        overflow: 'hidden'
      }}
    >
      {/* Toolbar cao 36px */}
      <div
        style={{
          height: '36px',
          background: 'var(--bg-sidebar)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 12px',
          userSelect: 'none',
          flexShrink: 0
        }}
      >
        {/* Điều hướng trang */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <button
            type="button"
            title="Trang trước"
            disabled={currentPage <= 1}
            onClick={() => scrollToPage(currentPage - 1)}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text)',
              cursor: currentPage <= 1 ? 'default' : 'pointer',
              opacity: currentPage <= 1 ? 0.4 : 0.8,
              padding: '4px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center'
            }}
          >
            <ChevronLeft size={16} />
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}>
            <input
              type="text"
              value={pageInput}
              onChange={handlePageInputChange}
              onKeyDown={handlePageInputSubmit}
              onBlur={() => setPageInput(String(currentPage))}
              style={{
                width: '36px',
                height: '22px',
                textAlign: 'center',
                background: 'var(--bg-input)',
                border: '1px solid var(--border)',
                borderRadius: '3px',
                fontSize: '12px',
                padding: 0
              }}
            />
            <span style={{ color: 'var(--text-muted)' }}>/ {doc.numPages}</span>
          </div>

          <button
            type="button"
            title="Trang sau"
            disabled={currentPage >= doc.numPages}
            onClick={() => scrollToPage(currentPage + 1)}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text)',
              cursor: currentPage >= doc.numPages ? 'default' : 'pointer',
              opacity: currentPage >= doc.numPages ? 0.4 : 0.8,
              padding: '4px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center'
            }}
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Zoom controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            title="Thu nhỏ"
            disabled={scale <= 0.5}
            onClick={() => handleZoom(-0.25)}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text)',
              cursor: scale <= 0.5 ? 'default' : 'pointer',
              opacity: scale <= 0.5 ? 0.4 : 0.8,
              padding: '4px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center'
            }}
          >
            <ZoomOut size={16} />
          </button>

          <span
            style={{
              fontSize: '12px',
              minWidth: '42px',
              textAlign: 'center',
              color: 'var(--text)'
            }}
          >
            {Math.round(scale * 100)}%
          </span>

          <button
            type="button"
            title="Phóng to"
            disabled={scale >= 3.0}
            onClick={() => handleZoom(0.25)}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text)',
              cursor: scale >= 3.0 ? 'default' : 'pointer',
              opacity: scale >= 3.0 ? 0.4 : 0.8,
              padding: '4px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center'
            }}
          >
            <ZoomIn size={16} />
          </button>

          <button
            type="button"
            title="Vừa chiều rộng"
            onClick={handleFitWidth}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text)',
              cursor: 'pointer',
              opacity: 0.8,
              padding: '4px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              marginLeft: '4px'
            }}
          >
            <Maximize2 size={15} />
          </button>
        </div>

        {/* Nút cắt ảnh (W7) - Hiện tại disabled */}
        <div>
          <button
            type="button"
            disabled
            title="Cắt ảnh câu hỏi / công thức (Tuần 7)"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              background: 'transparent',
              border: '1px solid var(--border)',
              borderRadius: '4px',
              padding: '3px 8px',
              fontSize: '11px',
              color: 'var(--text-muted)',
              cursor: 'not-allowed',
              opacity: 0.5
            }}
          >
            <Crop size={13} />
            <span>Cắt ảnh</span>
          </button>
        </div>
      </div>

      {/* Vùng cuộn danh sách trang */}
      <div
        ref={scrollRef}
        className="pdf-scroll"
        style={{
          flex: 1,
          overflow: 'auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '16px 12px',
          gap: '12px'
        }}
      >
        {Array.from({ length: doc.numPages }, (_, i) => {
          const pageNum = i + 1
          const size = sizes[i] || { w: 600, h: 800 }
          const pageHighlight = highlight?.pages.find((p) => p.page === pageNum)
          return (
            <PdfPage key={pageNum} doc={doc} pageNum={pageNum} size={size} scale={scale}>
              {pageHighlight && pageHighlight.rects.length > 0 && (
                <BBoxOverlay rects={pageHighlight.rects} nonce={highlight!.nonce} />
              )}
            </PdfPage>
          )
        })}
      </div>
    </div>
  )
}
