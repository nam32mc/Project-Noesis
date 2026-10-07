import React, { useEffect, useRef, useState, useCallback } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url'
import { IndexedFile } from '../../types'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { PDFPageItem } from './PDFPageItem'
import { AlertCircle, Loader2 } from 'lucide-react'

// Configure pdfjs worker URL via Vite's asset URL resolution
try {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker
} catch (e) {
  console.warn('[PDFViewer] Worker setup warning:', e)
}

interface PDFViewerProps {
  file: IndexedFile
}

export const PDFViewer: React.FC<PDFViewerProps> = ({ file }) => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const isProgrammaticScrollRef = useRef<boolean>(false)
  const lastReportedPageRef = useRef<number>(1)
  const scrollTimeoutRef = useRef<any>(null)

  const [pdfDoc, setPdfDoc] = useState<any>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [numPages, setNumPages] = useState<number>(1)
  const [defaultDimensions, setDefaultDimensions] = useState<{
    width: number
    height: number
  } | null>(null)

  const currentPage = useWorkspaceStore((state) => state.currentPage)
  const zoomLevel = useWorkspaceStore((state) => state.zoomLevel)
  const setTotalPages = useWorkspaceStore((state) => state.setTotalPages)
  const setCurrentPage = useWorkspaceStore((state) => state.setCurrentPage)

  // 1. Reset scroll and active page immediately whenever file changes
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = 0
    }
    lastReportedPageRef.current = 1
    setCurrentPage(1)
  }, [file.file_path, setCurrentPage])

  // 2. Load PDF Document from IPC buffer
  useEffect(() => {
    let isCancelled = false

    async function loadPdf() {
      try {
        setLoading(true)
        setErrorMessage(null)
        setPdfDoc(null)

        let buffer: Uint8Array
        if (window.electronAPI?.readFileBuffer) {
          const raw = await window.electronAPI.readFileBuffer(file.file_path)
          buffer = raw instanceof Uint8Array ? raw : new Uint8Array(raw)
        } else {
          // Browser fallback
          const browserFiles: Map<string, File> = (window as any).__browserFiles
          const matched = browserFiles?.get(file.filename) || browserFiles?.get(file.file_path)
          if (matched) {
            const ab = await matched.arrayBuffer()
            buffer = new Uint8Array(ab)
          } else {
            throw new Error(
              'Đang chạy trên trình duyệt web. Vui lòng mở lại tệp bằng nút Mở Thư Mục hoặc dùng ứng dụng Desktop Noesis.'
            )
          }
        }

        if (isCancelled) return

        const loadingTask = pdfjsLib.getDocument({
          data: buffer,
          cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/cmaps/',
          cMapPacked: true,
          standardFontDataUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/standard_fonts/'
        })

        const doc = await loadingTask.promise
        if (isCancelled) return

        // Fetch page 1 dimensions once for instant initial layout placeholders
        try {
          const p1 = await doc.getPage(1)
          const vp = p1.getViewport({ scale: zoomLevel / 100 })
          setDefaultDimensions({
            width: Math.floor(vp.width),
            height: Math.floor(vp.height)
          })
        } catch {
          // fallback default dimensions
          setDefaultDimensions({ width: 700, height: 990 })
        }

        if (isCancelled) return

        setPdfDoc(doc)
        setNumPages(doc.numPages)
        setTotalPages(doc.numPages)

        // Ensure container starts at top
        if (containerRef.current) {
          containerRef.current.scrollTop = 0
        }
      } catch (err: any) {
        if (!isCancelled) {
          console.error('[PDFViewer] Error loading PDF file:', err)
          setErrorMessage(err.message || 'Không thể mở tệp PDF này.')
        }
      } finally {
        if (!isCancelled) {
          setLoading(false)
        }
      }
    }

    loadPdf()

    return () => {
      isCancelled = true
    }
  }, [file.file_path, file.filename, setTotalPages, zoomLevel])

  // 3. User Scrolling: Detect active page based on visible scroll position
  // IMPORTANT: This updates the store for toolbar display WITHOUT triggering programmatic scroll
  const handleScroll = useCallback(() => {
    if (isProgrammaticScrollRef.current) return

    const container = containerRef.current
    if (!container || !pdfDoc) return

    const containerRect = container.getBoundingClientRect()
    const probeY = containerRect.top + 140 // 140px below toolbar

    let activePage = 1
    let minDistance = Infinity

    for (let p = 1; p <= numPages; p++) {
      const pageEl = document.getElementById(`pdf-page-${p}`)
      if (pageEl) {
        const rect = pageEl.getBoundingClientRect()
        if (rect.top <= probeY && rect.bottom >= probeY) {
          activePage = p
          break
        }
        const dist = Math.abs(rect.top - probeY)
        if (dist < minDistance) {
          minDistance = dist
          activePage = p
        }
      }
    }

    if (activePage !== lastReportedPageRef.current) {
      lastReportedPageRef.current = activePage
      setCurrentPage(activePage)
    }
  }, [numPages, pdfDoc, setCurrentPage])

  // 4. Programmatic Jump (ONLY when currentPage changes externally from toolbar/citation)
  useEffect(() => {
    if (!pdfDoc) return
    // If currentPage matches our scroll detection, ignore (prevents feedback loop!)
    if (currentPage === lastReportedPageRef.current) return

    const targetEl = document.getElementById(`pdf-page-${currentPage}`)
    const container = containerRef.current
    if (targetEl && container) {
      isProgrammaticScrollRef.current = true
      lastReportedPageRef.current = currentPage

      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' })

      if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current)
      scrollTimeoutRef.current = setTimeout(() => {
        isProgrammaticScrollRef.current = false
      }, 700)
    }
  }, [currentPage, pdfDoc])

  if (errorMessage) {
    return (
      <div className="viewer-error-container">
        <AlertCircle size={36} color="#ef4444" />
        <h3 style={{ color: '#fff', margin: '12px 0 6px 0' }}>Không thể hiển thị tài liệu PDF</h3>
        <p style={{ color: '#94a3b8', fontSize: '0.82rem', maxWidth: 420, textAlign: 'center' }}>
          {errorMessage}
        </p>
      </div>
    )
  }

  return (
    <div className="pdf-viewer-container" ref={containerRef} onScroll={handleScroll}>
      {loading && (
        <div className="viewer-loading-overlay">
          <Loader2 size={32} className="spin-icon" color="#8b5cf6" />
          <span style={{ fontSize: '0.82rem', color: '#cbd5e1' }}>Đang nạp tài liệu PDF...</span>
        </div>
      )}

      {pdfDoc && (
        <div className="pdf-continuous-flow">
          {Array.from({ length: numPages }, (_, idx) => idx + 1).map((pageNum) => (
            <PDFPageItem
              key={pageNum}
              doc={pdfDoc}
              pageNumber={pageNum}
              zoomLevel={zoomLevel}
              defaultDimensions={defaultDimensions}
              scrollContainerRef={containerRef}
            />
          ))}
        </div>
      )}
    </div>
  )
}
