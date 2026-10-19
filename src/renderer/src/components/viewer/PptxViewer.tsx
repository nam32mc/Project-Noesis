import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Loader2, AlertCircle } from 'lucide-react'
import { ipc } from '../../lib/ipc'
import { useWorkspaceStore } from '../../stores/workspaceStore'

interface PptxSlide {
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
  const containerRef = useRef<HTMLDivElement>(null)
  const pendingJump = useWorkspaceStore((s) => s.pendingJump)
  const clearJump = useWorkspaceStore((s) => s.clearJump)

  const [slides, setSlides] = useState<PptxSlide[]>([])
  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  const hasLoadedRef = useRef<boolean>(false)

  const loadPptx = useCallback(async () => {
    if (hasLoadedRef.current) return
    hasLoadedRef.current = true
    setLoading(true)
    setError(null)

    try {
      const res = await ipc('file:getPptxSlides', { fileId })
      setSlides(res.slides)
    } catch (err) {
      console.error('Failed to load PPTX:', err)
      setError(err instanceof Error ? err.message : 'Không thể tải tệp PowerPoint')
    } finally {
      setLoading(false)
    }
  }, [fileId])

  useEffect(() => {
    if (active && !hasLoadedRef.current) {
      loadPptx()
    }
  }, [active, loadPptx])

  // Xử lý pendingJump: highlight slide và scroll vào giữa màn hình
  useEffect(() => {
    if (!active || slides.length === 0 || !containerRef.current) return
    if (!pendingJump || pendingJump.fileId !== fileId) return
    if (pendingJump.locator.kind !== 'pptx') return

    const { slide } = pendingJump.locator

    // Xóa các highlight cũ
    const oldHls = containerRef.current.querySelectorAll('.hl')
    oldHls.forEach((el) => el.classList.remove('hl'))

    const targetSlide = containerRef.current.querySelector(
      `[data-slide="${slide}"]`
    ) as HTMLElement | null

    if (targetSlide) {
      targetSlide.classList.add('hl')
      targetSlide.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }

    clearJump()
  }, [pendingJump, slides, active, fileId, clearJump])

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
        <span style={{ fontSize: '12px' }}>Đang nạp bài trình chiếu (.pptx)...</span>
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
        <div style={{ fontSize: '13px', fontWeight: 500 }}>Lỗi tải tệp PPTX</div>
        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{error}</div>
        <button
          type="button"
          onClick={() => {
            hasLoadedRef.current = false
            loadPptx()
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

  return (
    <div
      ref={containerRef}
      style={{
        height: '100%',
        overflowY: 'auto',
        background: '#242424',
        padding: '24px 16px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '20px'
      }}
    >
      <style>{`
        [data-slide].hl {
          outline: 3px solid #ffcc00 !important;
          box-shadow: 0 0 24px rgba(255, 204, 0, 0.75) !important;
          transition: all 0.3s ease;
        }
      `}</style>
      {slides.length === 0 ? (
        <div style={{ color: 'var(--text-muted)', fontSize: '13px', marginTop: '40px' }}>
          Tài liệu PPTX không có slide nào
        </div>
      ) : (
        slides.map((slide) => {
          const hasImages = Boolean(slide.images && slide.images.length > 0)
          const hasContent = slide.title || slide.paragraphs.length > 0 || hasImages
          return (
            <div
              key={slide.index}
              data-slide={slide.index}
              style={{
                width: '100%',
                maxWidth: '780px',
                minHeight: '440px',
                backgroundColor: '#ffffff',
                color: '#1a1a1a',
                borderRadius: '6px',
                boxShadow: '0 3px 12px rgba(0, 0, 0, 0.45)',
                padding: '28px 36px',
                display: 'flex',
                flexDirection: 'column',
                position: 'relative',
                userSelect: 'text',
                boxSizing: 'border-box'
              }}
            >
              {/* Nhãn Slide n góc trên trái */}
              <div
                style={{
                  position: 'absolute',
                  top: '12px',
                  left: '16px',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: '#888888',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px'
                }}
              >
                Slide {slide.index}
              </div>

              {/* Tiêu đề slide */}
              {slide.title && (
                <h2
                  style={{
                    margin: '16px 0 16px 0',
                    fontSize: '20px',
                    fontWeight: 700,
                    color: '#111111',
                    borderBottom: '2px solid #e0e0e0',
                    paddingBottom: '8px',
                    lineHeight: '1.3'
                  }}
                >
                  {slide.title}
                </h2>
              )}

              {/* Nội dung đoạn văn / danh sách */}
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  fontSize: '13.5px',
                  lineHeight: '1.6'
                }}
              >
                {!hasContent ? (
                  <span style={{ color: '#888888', fontStyle: 'italic', marginTop: '16px' }}>
                    (Slide không có văn bản hoặc hình ảnh)
                  </span>
                ) : (
                  slide.paragraphs.map((p, idx) => (
                    <div
                      key={idx}
                      style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}
                    >
                      <span style={{ color: '#0e639c', fontWeight: 'bold' }}>•</span>
                      <span>{p}</span>
                    </div>
                  ))
                )}

                {/* Danh sách hình ảnh của slide */}
                {hasImages && (
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '12px',
                      marginTop: '16px',
                      justifyContent: 'center'
                    }}
                  >
                    {slide.images!.map((img, imgIdx) => (
                      <div
                        key={imgIdx}
                        onClick={() => setPreviewImage(img)}
                        title="Bấm để xem ảnh phóng to"
                        style={{
                          cursor: 'pointer',
                          borderRadius: '4px',
                          overflow: 'hidden',
                          border: '1px solid #e0e0e0',
                          background: '#f9f9f9',
                          transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          maxWidth: slide.images!.length === 1 ? '100%' : 'calc(50% - 6px)',
                          maxHeight: '280px'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.transform = 'scale(1.02)'
                          e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)'
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.transform = 'scale(1)'
                          e.currentTarget.style.boxShadow = 'none'
                        }}
                      >
                        <img
                          src={img}
                          alt={`Slide ${slide.index} Image ${imgIdx + 1}`}
                          style={{
                            maxWidth: '100%',
                            maxHeight: '280px',
                            objectFit: 'contain',
                            display: 'block'
                          }}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )
        })
      )}

      {/* Modal xem ảnh phóng to */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.85)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '24px',
            cursor: 'zoom-out'
          }}
        >
          <img
            src={previewImage}
            alt="Preview"
            style={{
              maxWidth: '90vw',
              maxHeight: '90vh',
              borderRadius: '6px',
              boxShadow: '0 8px 32px rgba(0, 0, 0, 0.6)',
              background: '#ffffff'
            }}
          />
        </div>
      )}
    </div>
  )
}
