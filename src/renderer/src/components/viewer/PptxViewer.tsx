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
  FileText
} from 'lucide-react'
import { PPTXViewer } from 'pptxviewjs'
import { ipc } from '../../lib/ipc'
import { useWorkspaceStore } from '../../stores/workspaceStore'

/*
 * Trình đọc PPTX render canvas — port trung thành từ PowerPoint.tsx của
 * vscode-office (cweijan), chính extension dùng pptxviewjs ^1.1.9 này.
 * Đã kiểm chứng bằng harness browser: deck 70 slides tiếng Việt render đúng
 * dấu, đúng layout, < 1 giây. Gia cố thêm so với bản gốc của extension:
 * - destroy viewer khi đóng tab (chống rò rỉ bộ nhớ)
 * - chống stale load khi đóng tab / bấm Thử lại (loadSeqRef)
 * - watchdog 30s: không bao giờ quay loading vô hạn
 * - currentIndexRef làm nguồn sự thật điều hướng (thư viện mutate
 *   currentSlideIndex khi render thumbnail offscreen)
 * - pendingJump: bấm trích dẫn [Slide N] từ chat → nhảy + tô sáng 2.8s
 */

const THUMB_WIDTH = 192
const THUMB_HEIGHT = 108
const SIDER_WIDTH = 220
const MIN_ZOOM = 0.5
const MAX_ZOOM = 4
const WHEEL_NAV_INTERVAL_MS = 300
const WHEEL_ZOOM_BASE = 1.004
const LOAD_TIMEOUT_MS = 30000
const HIGHLIGHT_MS = 2800

/*
 * BUG pptxviewjs v1.1.9 (đã kiểm chứng bằng ảnh trên màn hình scale 125%):
 * thư viện tính CỠ CHỮ theo window.devicePixelRatio nhưng tính LAYOUT theo
 * 96dpi → DPR ≠ 1 (125%/150% Windows) thì chữ to hơn hộp và CHỒNG lên nhau.
 * Cách sửa: ép window.devicePixelRatio = 1 trong suốt vòng đời viewer (bao
 * luôn thumbnail + timer re-render ẩn 200ms của thư viện). Đếm tham chiếu
 * để nhiều tab pptx mở cùng lúc không phá nhau; khôi phục DPR gốc khi đóng
 * tab cuối. Hệ quả: canvas vẽ ở độ phân giải CSS rồi trình duyệt phóng to —
 * chữ hơi mềm hơn chút trên màn HiDPI nhưng LAYOUT ĐÚNG như file gốc.
 */
let dprHoldCount = 0
const originalDprDesc = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio')

function holdDpr1(): void {
  dprHoldCount++
  if (dprHoldCount === 1) {
    Object.defineProperty(window, 'devicePixelRatio', { get: () => 1, configurable: true })
  }
}

function releaseDpr1(): void {
  if (dprHoldCount === 0) return
  dprHoldCount--
  if (dprHoldCount === 0 && originalDprDesc) {
    Object.defineProperty(window, 'devicePixelRatio', originalDprDesc)
  }
}

/*
 * BUG pptxviewjs v1.1.9 (đã kiểm chứng bằng ảnh, 2026-10-25): lineHeight của
 * đoạn lấy theo font-size CỦA ĐOẠN (mặc định 12pt) trong khi chữ vẽ theo
 * font-size của RUN. Slide có run 32pt trong đoạn không khai báo size → dòng
 * chỉ tiến ~16px trong khi chữ cao ~43px → CÁC DÒNG CHỒNG LÊN NHAU (bất kể
 * DPR). npm chưa có bản sửa (1.1.9 là mới nhất) nên vá bằng monkey-patch
 * prototype: nếu run lớn nhất trong dòng to hơn font đoạn thì line height
 * theo run lớn nhất — đúng cách PowerPoint tính.
 */
let lineHeightPatched = false

interface RunData {
  runProps?: { fontSize?: number }
}

function patchPptxLineHeight(viewer: PPTXViewer): void {
  if (lineHeightPatched) return
  // Tìm prototype chứa calculateStandardLineHeight trong chuỗi instance
  const seen = new Set<unknown>()
  const find = (o: unknown, depth: number): { calculateStandardLineHeight: unknown } | null => {
    if (!o || typeof o !== 'object' || depth > 4 || seen.has(o)) return null
    seen.add(o)
    const proto = Object.getPrototypeOf(o) as Record<string, unknown> | null
    if (proto && typeof proto.calculateStandardLineHeight === 'function') {
      return proto as { calculateStandardLineHeight: unknown }
    }
    for (const key of Object.keys(o)) {
      try {
        const child = (o as Record<string, unknown>)[key]
        if (child && typeof child === 'object') {
          const found = find(child, depth + 1)
          if (found) return found
        }
      } catch {
        // bỏ qua thuộc tính không đọc được
      }
    }
    return null
  }
  const proto = find(viewer, 0)
  if (!proto) return
  const protoAny = proto as Record<string, unknown> & {
    calculateStandardLineHeight: (
      paraProps: { lineHeight?: number } | null,
      wrappedLines: { runs?: RunData[] }[] | null
    ) => number
    getTextScaleFactor?: () => number
  }
  const original = protoAny.calculateStandardLineHeight
  if (typeof original !== 'function') return

  protoAny.calculateStandardLineHeight = function patchedCalculateStandardLineHeight(
    this: { getTextScaleFactor?: () => number },
    paraProps: { lineHeight?: number } | null,
    wrappedLines: { runs?: RunData[] }[] | null
  ): number {
    const height = original.call(this, paraProps, wrappedLines)
    try {
      if (wrappedLines && wrappedLines.length > 0) {
        let maxRunFontSize = 0
        for (const line of wrappedLines) {
          for (const runData of line.runs ?? []) {
            const fontSize = runData.runProps?.fontSize
            if (typeof fontSize === 'number' && fontSize > maxRunFontSize) {
              maxRunFontSize = fontSize
            }
          }
        }
        if (maxRunFontSize > 0) {
          const scaleFactor = this.getTextScaleFactor?.() ?? 1
          const percent = paraProps?.lineHeight ?? 100
          const needed = (maxRunFontSize * scaleFactor * percent) / 100
          if (needed > height) return needed
        }
      }
    } catch {
      // nếu tính sai thì dùng height gốc
    }
    return height
  }
  lineHeightPatched = true
}

async function waitForCanvasContainer(
  wrap: HTMLElement
): Promise<{ width: number; height: number }> {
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

function clampPan(
  x: number,
  y: number,
  zoomLevel: number,
  wrap: HTMLElement,
  canvas: HTMLCanvasElement
): { x: number; y: number } {
  if (zoomLevel <= 1) {
    return { x: 0, y: 0 }
  }
  const wrapW = wrap.clientWidth
  const wrapH = wrap.clientHeight
  const baseW = parseFloat(canvas.style.width) || canvas.clientWidth
  const baseH = parseFloat(canvas.style.height) || canvas.clientHeight
  const maxX = Math.max(0, (baseW * zoomLevel - wrapW) / 2)
  const maxY = Math.max(0, (baseH * zoomLevel - wrapH) / 2)
  return {
    x: Math.min(maxX, Math.max(-maxX, x)),
    y: Math.min(maxY, Math.max(-maxY, y))
  }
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
  const wheelNavLockRef = useRef(0)
  // true chỉ khi load THÀNH CÔNG (không phải "đã gọi load") — xem effect nạp
  const hasLoadedRef = useRef(false)
  const zoomRef = useRef(1)
  const panRef = useRef({ x: 0, y: 0 })
  const dragRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(
    null
  )
  const currentIndexRef = useRef(0)
  const loadSeqRef = useRef(0)
  const hlTimerRef = useRef(0)

  const pendingJump = useWorkspaceStore((s) => s.pendingJump)
  const clearJump = useWorkspaceStore((s) => s.clearJump)

  const [loading, setLoading] = useState(true)
  const [thumbsLoading, setThumbsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [slideCount, setSlideCount] = useState(0)
  const [thumbnails, setThumbnails] = useState<string[]>([])
  const [slideInput, setSlideInput] = useState('1')
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const [highlightNonce, setHighlightNonce] = useState<number | null>(null)
  // Chế độ text dự phòng (plan W9-T6, quyết định hybrid): đọc qua parser jszip
  // riêng — dùng khi deck lạ/lỗi font trên canvas. KHÔNG đụng 2 monkey-patch ở trên.
  const [textMode, setTextMode] = useState(false)
  const [slidesText, setSlidesText] = useState<
    { index: number; title: string; paragraphs: string[] }[] | null
  >(null)
  const [textLoading, setTextLoading] = useState(false)
  const [textError, setTextError] = useState<string | null>(null)
  const [hlSlide, setHlSlide] = useState<number | null>(null)
  const textSlideRefs = useRef<(HTMLDivElement | null)[]>([])

  useEffect(() => {
    zoomRef.current = zoom
  }, [zoom])

  useEffect(() => {
    panRef.current = pan
  }, [pan])

  useEffect(() => {
    currentIndexRef.current = currentIndex
  }, [currentIndex])

  const resetView = useCallback(() => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }, [])

  const applyPan = useCallback((x: number, y: number, zoomLevel = zoomRef.current) => {
    const wrap = canvasWrapRef.current
    const canvas = canvasRef.current
    if (!wrap || !canvas) {
      return
    }
    setPan(clampPan(x, y, zoomLevel, wrap, canvas))
  }, [])

  const setZoomLevel = useCallback((value: number | ((prev: number) => number)) => {
    setZoom((prev) => {
      const next = typeof value === 'function' ? value(prev) : value
      const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next))
      if (clamped <= 1) {
        setPan({ x: 0, y: 0 })
      } else {
        const wrap = canvasWrapRef.current
        const canvas = canvasRef.current
        if (wrap && canvas) {
          setPan((current) => clampPan(current.x, current.y, clamped, wrap, canvas))
        }
      }
      return clamped
    })
  }, [])

  const syncCanvasSize = useCallback((): boolean => {
    const canvas = canvasRef.current
    const wrap = canvasWrapRef.current
    if (!canvas || !wrap) {
      return false
    }
    const width = wrap.clientWidth
    const height = wrap.clientHeight
    if (width <= 0 || height <= 0) {
      return false
    }
    applyCanvasSize(canvas, width, height)
    return true
  }, [])

  const rerenderSlide = useCallback(async () => {
    const viewer = viewerRef.current
    const canvas = canvasRef.current
    if (!viewer || !canvas || !syncCanvasSize()) {
      return
    }
    await viewer.render(canvas)
  }, [syncCanvasSize])

  const selectSlide = useCallback(
    async (index: number) => {
      const viewer = viewerRef.current
      const canvas = canvasRef.current
      if (!viewer || !canvas || index < 0 || index >= viewer.getSlideCount()) {
        return
      }
      syncCanvasSize()
      await viewer.goToSlide(index, canvas)
      setCurrentIndex(index)
      setSlideInput(String(index + 1))
      resetView()
    },
    [syncCanvasSize, resetView]
  )

  const ensureSlidesText = useCallback(async (): Promise<void> => {
    if (slidesText || textLoading) return
    setTextLoading(true)
    setTextError(null)
    try {
      const res = await ipc('file:getPptxSlides', { fileId })
      setSlidesText(res.slides)
    } catch (e) {
      setTextError(e instanceof Error ? e.message : 'Không đọc được nội dung slide')
    } finally {
      setTextLoading(false)
    }
  }, [fileId, slidesText, textLoading])

  const toggleTextMode = useCallback((): void => {
    const next = !textMode
    setTextMode(next)
    if (next) void ensureSlidesText()
  }, [textMode, ensureSlidesText])

  // Điều hướng dùng chung cho cả 2 chế độ — canvas: vẽ slide; text: cuộn khối slide
  const gotoSlide = useCallback(
    (index: number): void => {
      const count = textMode ? (slidesText?.length ?? 0) : slideCount
      if (count === 0 || index < 0 || index >= count) return
      if (textMode) {
        setCurrentIndex(index)
        setSlideInput(String(index + 1))
        textSlideRefs.current[index]?.scrollIntoView({ block: 'center', behavior: 'smooth' })
        return
      }
      void selectSlide(index)
    },
    [textMode, slidesText, slideCount, selectSlide]
  )

  const loadPresentation = useCallback(async (): Promise<void> => {
    const seq = ++loadSeqRef.current
    setLoading(true)
    setThumbsLoading(false)
    setError(null)
    setThumbnails([])
    setCurrentIndex(0)
    currentIndexRef.current = 0
    setSlideCount(0)
    setSlideInput('1')
    resetView()
    if (viewerRef.current) {
      viewerRef.current.destroy()
      viewerRef.current = null
      releaseDpr1()
    }

    let finished = false
    const watchdog = window.setTimeout(() => {
      if (!finished && seq === loadSeqRef.current) {
        if (viewerRef.current) {
          viewerRef.current.destroy()
          viewerRef.current = null
          releaseDpr1()
        }
        setError('Quá thời gian tải tệp (30s). Thử lại?')
        setLoading(false)
        setThumbsLoading(false)
      }
    }, LOAD_TIMEOUT_MS)

    let heldViewer: PPTXViewer | null = null
    try {
      const bytes = await ipc('file:readBinary', { fileId })
      if (seq !== loadSeqRef.current) return
      const buffer = (bytes.buffer as ArrayBuffer).slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength
      )

      const canvas = canvasRef.current
      const wrap = canvasWrapRef.current
      if (!canvas || !wrap) {
        throw new Error('Canvas container chưa sẵn sàng')
      }

      // Ẩn spinner trước như vscode-office — nội dung hiện dần sau đó
      setLoading(false)
      await waitForCanvasContainer(wrap)
      if (seq !== loadSeqRef.current) return
      if (wrap.clientWidth <= 0 || wrap.clientHeight <= 0) {
        throw new Error('Không đo được kích thước vùng hiển thị (tab chưa hiển thị?)')
      }
      applyCanvasSize(canvas, wrap.clientWidth, wrap.clientHeight)

      const viewer = new PPTXViewer({
        canvas,
        slideSizeMode: 'fit',
        backgroundColor: '#ffffff'
      })
      heldViewer = viewer
      holdDpr1()
      await viewer.loadFile(buffer)
      // Vá lineHeight sau khi processor khởi tạo (cần instance sống)
      patchPptxLineHeight(viewer)
      if (seq !== loadSeqRef.current) {
        viewer.destroy()
        releaseDpr1()
        return
      }
      await viewer.render(canvas)
      if (seq !== loadSeqRef.current) {
        viewer.destroy()
        releaseDpr1()
        return
      }

      const count = viewer.getSlideCount()
      const activeIndex = viewer.getCurrentSlideIndex()
      viewerRef.current = viewer
      // Chỉ đánh dấu "đã load" khi THÀNH CÔNG để lần mount lại (StrictMode/dev)
      // hoặc tab ẩn→hiện không bị kẹt spinner
      hasLoadedRef.current = true
      setSlideCount(count)
      setCurrentIndex(activeIndex)
      currentIndexRef.current = activeIndex
      setSlideInput(String(activeIndex + 1))

      // Sinh thumbnail offscreen rồi phục hồi slide đang xem trên canvas chính
      setThumbsLoading(true)
      const urls = await generateThumbnails(viewer, count)
      if (seq !== loadSeqRef.current) return
      setThumbnails(urls)
      applyCanvasSize(canvas, wrap.clientWidth, wrap.clientHeight)
      const restoreIndex = currentIndexRef.current
      await viewer.goToSlide(restoreIndex, canvas)
      await viewer.render(canvas)
      setCurrentIndex(restoreIndex)
    } catch (e) {
      if (heldViewer) {
        heldViewer.destroy()
        if (viewerRef.current === heldViewer) {
          viewerRef.current = null
        }
        releaseDpr1()
      }
      if (seq === loadSeqRef.current) {
        console.error('Lỗi khi nạp PPTX:', e)
        setError(e instanceof Error ? e.message : 'Không thể tải tệp trình chiếu')
        setLoading(false)
      }
    } finally {
      window.clearTimeout(watchdog)
      finished = true
      if (seq === loadSeqRef.current) {
        setThumbsLoading(false)
      }
    }
  }, [fileId, resetView])

  // Nạp lần đầu khi tab active; khi quay lại tab thì vẽ lại (kích thước có thể đổi).
  // LƯU Ý StrictMode (dev) mount → cleanup → mount lại: KHÔNG đánh dấu "đã gọi"
  // trước — cleanup bump loadSeqRef sẽ huỷ lượt load đầu, lượt load của lần
  // mount thứ hai phải được phép chạy. Chỉ chặn khi load đã HOÀN TẤT.
  useEffect(() => {
    if (!active) return
    if (hasLoadedRef.current) {
      requestAnimationFrame(() => {
        void rerenderSlide()
      })
      return
    }
    void loadPresentation()
  }, [active, loadPresentation, rerenderSlide])

  // Giải phóng viewer khi đóng tab
  useEffect(() => {
    return () => {
      loadSeqRef.current += 1
      window.clearTimeout(hlTimerRef.current)
      if (viewerRef.current) {
        viewerRef.current.destroy()
        viewerRef.current = null
        releaseDpr1()
      }
    }
  }, [])

  // Tự cuộn thumbnail active vào tầm nhìn
  useEffect(() => {
    thumbRefs.current[currentIndex]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [currentIndex, thumbnails])

  // Resize container → vẽ lại
  useEffect(() => {
    const el = canvasWrapRef.current
    if (!el) return
    let timeout: ReturnType<typeof setTimeout>
    const observer = new ResizeObserver(() => {
      clearTimeout(timeout)
      timeout = setTimeout(() => {
        void rerenderSlide()
      }, 100)
    })
    observer.observe(el)
    return () => {
      clearTimeout(timeout)
      observer.disconnect()
    }
  }, [rerenderSlide])

  // Lăn chuột: Ctrl+wheel zoom / wheel pan khi zoom>1 / wheel đổi slide
  useEffect(() => {
    const el = mainPanelRef.current
    if (!el) return

    const onWheel = (e: WheelEvent): void => {
      if (loading) return
      // Chế độ text: để cuộn danh sách slide tự nhiên
      if (textMode) return
      const viewer = viewerRef.current
      if (!viewer) return

      if (e.ctrlKey) {
        e.preventDefault()
        const factor = Math.pow(WHEEL_ZOOM_BASE, -e.deltaY)
        setZoomLevel((value) => value * factor)
        return
      }

      if (zoomRef.current > 1) {
        e.preventDefault()
        applyPan(panRef.current.x, panRef.current.y - e.deltaY)
        return
      }

      e.preventDefault()
      const now = Date.now()
      if (now - wheelNavLockRef.current < WHEEL_NAV_INTERVAL_MS) {
        return
      }
      wheelNavLockRef.current = now

      const current = currentIndexRef.current
      if (e.deltaY > 0) {
        void selectSlide(Math.min(current + 1, viewer.getSlideCount() - 1))
      } else if (e.deltaY < 0) {
        void selectSlide(Math.max(current - 1, 0))
      }
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [loading, textMode, selectSlide, applyPan, setZoomLevel])

  // Kéo chuột pan khi zoom > 100%
  useEffect(() => {
    const el = canvasWrapRef.current
    if (!el) return

    const onMouseDown = (e: MouseEvent): void => {
      if (zoomRef.current <= 1 || e.button !== 0) {
        return
      }
      e.preventDefault()
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        panX: panRef.current.x,
        panY: panRef.current.y
      }
      setDragging(true)
    }

    const onMouseMove = (e: MouseEvent): void => {
      const drag = dragRef.current
      if (!drag) {
        return
      }
      e.preventDefault()
      applyPan(drag.panX + e.clientX - drag.startX, drag.panY + e.clientY - drag.startY)
    }

    const endDrag = (): void => {
      dragRef.current = null
      setDragging(false)
    }

    el.addEventListener('mousedown', onMouseDown)
    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', endDrag)
    return () => {
      el.removeEventListener('mousedown', onMouseDown)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', endDrag)
    }
  }, [applyPan])

  // Phím tắt (chỉ tab active, bỏ qua khi đang gõ ô nhập)
  useEffect(() => {
    if (!active) return

    const onKeyDown = (e: KeyboardEvent): void => {
      const tag = (document.activeElement?.tagName || '').toLowerCase()
      if (tag === 'input' || tag === 'textarea') return
      if (loading) return
      if (!textMode && !viewerRef.current) return

      const current = currentIndexRef.current
      if (
        e.key === 'ArrowRight' ||
        e.key === 'ArrowDown' ||
        e.key === 'PageDown' ||
        e.key === ' '
      ) {
        e.preventDefault()
        gotoSlide(current + 1)
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault()
        gotoSlide(current - 1)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [active, loading, textMode, gotoSlide])

  // pendingJump: bấm trích dẫn nguồn AI [Slide X] → cuộn + tô sáng (cả 2 chế độ).
  // setState phản ứng với external store (zustand); clearJump() làm effect
  // chạy lại ngay nên timer tự tắt phải quản bằng ref, không đặt trong cleanup.
  useEffect(() => {
    if (!active) return
    if (!pendingJump || pendingJump.fileId !== fileId) return
    if (pendingJump.locator.kind !== 'pptx') return

    const max = textMode ? (slidesText?.length ?? 0) : slideCount
    if (max === 0) return
    if (!textMode && !viewerRef.current) return

    const target = Math.min(Math.max(pendingJump.locator.slide - 1, 0), max - 1)
    if (textMode) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCurrentIndex(target)
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSlideInput(String(target + 1))
      textSlideRefs.current[target]?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    } else {
      void selectSlide(target)
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHighlightNonce(pendingJump.nonce)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHlSlide(target)

    window.clearTimeout(hlTimerRef.current)
    hlTimerRef.current = window.setTimeout(() => {
      setHighlightNonce(null)
      setHlSlide(null)
    }, HIGHLIGHT_MS)

    clearJump()
  }, [pendingJump, active, slideCount, slidesText, textMode, fileId, selectSlide, clearJump])

  const handleZoomIn = (): void => {
    setZoomLevel((prev) => Number((prev + 0.15).toFixed(2)))
  }

  const handleZoomOut = (): void => {
    setZoomLevel((prev) => Number((prev - 0.15).toFixed(2)))
  }

  const handleResetZoom = (): void => {
    setZoomLevel(1)
  }

  // Số slide dùng cho điều hướng: canvas dùng viewer, text dùng parser jszip
  const navCount = textMode ? (slidesText?.length ?? 0) : slideCount

  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        width: '100%',
        background: '#181818',
        overflow: 'hidden',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif'
      }}
    >
      {/* Loading Overlay */}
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
          <span style={{ fontSize: '13px', color: '#cccccc' }}>
            Đang nạp trình chiếu PowerPoint...
          </span>
        </div>
      )}

      {/* Error Overlay */}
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
          <div
            style={{ fontSize: '12px', color: '#888888', maxWidth: '420px', textAlign: 'center' }}
          >
            {error}
          </div>
          <button
            type="button"
            onClick={() => void loadPresentation()}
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

      {/* Header Toolbar */}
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Presentation size={15} style={{ opacity: 0.7 }} />
          <span style={{ fontSize: '11px', color: '#888888' }}>
            {navCount > 0 ? `${navCount} slides` : 'Trình chiếu PowerPoint'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            title="Slide trước (Mũi tên trái)"
            disabled={currentIndex <= 0}
            onClick={() => gotoSlide(currentIndex - 1)}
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
                  if (!isNaN(num)) gotoSlide(num - 1)
                }
              }}
              onBlur={() => {
                const num = parseInt(slideInput, 10)
                if (!isNaN(num)) gotoSlide(num - 1)
                else setSlideInput(String(currentIndex + 1))
              }}
              style={{
                width: '38px',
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
            <span style={{ color: '#888888', fontSize: '11px' }}>/ {navCount || 1}</span>
          </div>

          <button
            type="button"
            title="Slide kế tiếp (Mũi tên phải)"
            disabled={currentIndex >= navCount - 1}
            onClick={() => gotoSlide(currentIndex + 1)}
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

          <div style={{ width: '1px', height: '16px', background: '#3c3c3c', margin: '0 4px' }} />

          <button
            type="button"
            title="Thu nhỏ"
            disabled={zoom <= MIN_ZOOM}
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

          <span
            style={{ minWidth: '42px', textAlign: 'center', fontSize: '11px', color: '#aaaaaa' }}
          >
            {Math.round(zoom * 100)}%
          </span>

          <button
            type="button"
            title="Phóng to"
            disabled={zoom >= MAX_ZOOM}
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
            title="Về 100%"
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

          <div style={{ width: '1px', height: '16px', background: '#3c3c3c', margin: '0 4px' }} />

          <button
            type="button"
            title={
              textMode
                ? 'Về chế độ canvas (hiển thị như PowerPoint)'
                : 'Chế độ text (dự phòng khi canvas lỗi font/deck lạ)'
            }
            onClick={toggleTextMode}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '4px',
              height: '26px',
              padding: '0 8px',
              borderRadius: '3px',
              background: textMode ? 'rgba(0, 122, 204, 0.25)' : 'transparent',
              border: textMode ? '1px solid var(--accent, #007acc)' : '1px solid transparent',
              color: textMode ? '#4fc3f7' : '#cccccc',
              cursor: 'pointer',
              fontSize: '11px'
            }}
          >
            <FileText size={13} />
            {textMode ? 'Chế độ canvas' : 'Chế độ text'}
          </button>
        </div>
      </div>

      {/* Main: Thumbnails Sider + Canvas Stage */}
      <div style={{ flex: 1, display: 'flex', minHeight: 0, overflow: 'hidden' }}>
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
              {thumbnails.map((url, index) => (
                <div
                  key={index}
                  ref={(el) => {
                    thumbRefs.current[index] = el
                  }}
                  onClick={() => gotoSlide(index)}
                  style={{
                    position: 'relative',
                    padding: '4px',
                    borderRadius: '4px',
                    background: '#1e1e1e',
                    border:
                      index === currentIndex
                        ? '2px solid var(--accent, #007acc)'
                        : '2px solid transparent',
                    boxShadow: index === currentIndex ? '0 0 10px rgba(0, 122, 204, 0.5)' : 'none',
                    cursor: 'pointer',
                    transition: 'border-color 0.15s, box-shadow 0.15s'
                  }}
                >
                  {url ? (
                    <img
                      src={url}
                      alt={`Slide ${index + 1}`}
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
                    {index + 1}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Center Stage */}
        <div
          ref={mainPanelRef}
          style={{ flex: 1, position: 'relative', overflow: 'hidden', background: '#181818' }}
        >
          <div
            ref={canvasWrapRef}
            style={{
              position: 'absolute',
              inset: '0 0 29px 0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              cursor: zoom > 1 ? (dragging ? 'grabbing' : 'grab') : 'default'
            }}
          >
            <div
              style={{
                transform: getStageTransform(zoom, pan),
                transformOrigin: '50% 50%',
                flexShrink: 0,
                willChange: 'transform',
                boxShadow: highlightNonce
                  ? '0 0 0 3px #ffcc00, 0 0 30px rgba(255, 204, 0, 0.85)'
                  : '0 4px 28px rgba(0, 0, 0, 0.65)',
                transition: 'box-shadow 0.3s ease',
                borderRadius: '4px',
                lineHeight: 0
              }}
            >
              <canvas
                ref={canvasRef}
                style={{ display: 'block', background: '#ffffff', borderRadius: '4px' }}
              />
            </div>
          </div>

          {/* Chế độ text (dự phòng) — phủ lên canvas, canvas vẫn giữ sống phía dưới */}
          {textMode && (
            <div
              style={{
                position: 'absolute',
                inset: '0 0 29px 0',
                overflowY: 'auto',
                background: '#1e1e1e',
                padding: '16px 20px',
                zIndex: 2
              }}
            >
              {textLoading && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    justifyContent: 'center',
                    padding: '32px 0',
                    color: '#aaaaaa',
                    fontSize: '13px'
                  }}
                >
                  <Loader2 size={16} className="animate-spin" /> Đang đọc nội dung slide…
                </div>
              )}
              {!textLoading && textError && (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '32px 0',
                    color: 'var(--danger, #ff4d4f)',
                    fontSize: '13px'
                  }}
                >
                  <AlertCircle size={28} />
                  {textError}
                  <button
                    type="button"
                    onClick={() => void ensureSlidesText()}
                    style={{
                      background: '#252526',
                      color: '#ffffff',
                      border: '1px solid #3c3c3c',
                      borderRadius: '4px',
                      padding: '6px 16px',
                      fontSize: '12px',
                      cursor: 'pointer'
                    }}
                  >
                    Thử lại
                  </button>
                </div>
              )}
              {!textLoading &&
                !textError &&
                (slidesText ?? []).map((s, i) => (
                  <div
                    key={s.index}
                    ref={(el) => {
                      textSlideRefs.current[i] = el
                    }}
                    style={{
                      marginBottom: '14px',
                      padding: '12px 14px',
                      borderRadius: '6px',
                      background:
                        hlSlide === i && highlightNonce ? 'rgba(255, 204, 0, 0.16)' : '#252526',
                      border:
                        hlSlide === i && highlightNonce
                          ? '1px solid #ffcc00'
                          : '1px solid #333333',
                      transition: 'background 0.3s ease, border-color 0.3s ease'
                    }}
                  >
                    <div style={{ fontSize: '11px', color: '#888888', marginBottom: '8px' }}>
                      Slide {s.index}
                      {s.title ? ` — ${s.title}` : ''}
                    </div>
                    {s.paragraphs.length === 0 ? (
                      <div style={{ fontSize: '12px', color: '#666666' }}>(slide không có chữ)</div>
                    ) : (
                      s.paragraphs.map((p, j) => (
                        <p
                          key={j}
                          style={{
                            fontSize: '13px',
                            lineHeight: 1.6,
                            margin: '0 0 6px 0',
                            color: '#dddddd',
                            whiteSpace: 'pre-wrap'
                          }}
                        >
                          {p}
                        </p>
                      ))
                    )}
                  </div>
                ))}
            </div>
          )}

          {navCount > 0 && (
            <div
              style={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                right: 0,
                height: '29px',
                background: '#252526',
                borderTop: '1px solid #333333',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '12px',
                color: '#888888',
                userSelect: 'none',
                zIndex: 3
              }}
            >
              Slide {currentIndex + 1} / {navCount}
              {!textMode && zoom !== 1 && ` · ${Math.round(zoom * 100)}%`}
              {textMode && ' · chế độ text'}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
