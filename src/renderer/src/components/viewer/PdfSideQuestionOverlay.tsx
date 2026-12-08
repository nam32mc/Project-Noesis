import React from 'react'
import { useSideQuestionStore, toAnchorBoxRect } from '../../stores/sideQuestionStore'

interface PdfSideQuestionOverlayProps {
  fileId: string
  pageNum: number
}

export const PdfSideQuestionOverlay: React.FC<PdfSideQuestionOverlayProps> = ({
  fileId,
  pageNum
}) => {
  const threads = useSideQuestionStore((s) => s.threads)
  const activePopover = useSideQuestionStore((s) => s.activePopover)
  const openPopover = useSideQuestionStore((s) => s.openPopover)

  const pageThreads = threads.filter(
    (t) =>
      (t.anchor.kind === 'pdf-text' || t.anchor.kind === 'pdf-image') &&
      t.anchor.fileId === fileId &&
      t.anchor.page === pageNum
  )

  if (pageThreads.length === 0) return null

  return (
    <>
      {pageThreads.map((t) => {
        if (t.anchor.kind !== 'pdf-text' && t.anchor.kind !== 'pdf-image') return null
        const rects = t.anchor.kind === 'pdf-text' ? t.anchor.rects : [t.anchor.rect]
        if (rects.length === 0) return null

        const anchorRect = rects[0]
        const isOpen = activePopover?.threadId === t.id
        const isLoading = t.status === 'loading'
        const isError = t.status === 'error'
        const badgeBg = isLoading ? '#2563eb' : isError ? '#dc2626' : '#f59e0b'
        const badgeColor = isLoading || isError ? '#ffffff' : '#111827'

        return (
          <React.Fragment key={t.id}>
            {rects.map((r, idx) => (
              <div
                key={`${t.id}-r-${idx}`}
                style={{
                  position: 'absolute',
                  left: `${r.x * 100}%`,
                  top: `${r.y * 100}%`,
                  width: `${r.w * 100}%`,
                  height: `${r.h * 100}%`,
                  background:
                    t.anchor.kind === 'pdf-text'
                      ? 'rgba(245, 158, 11, 0.22)'
                      : 'rgba(59, 130, 246, 0.08)',
                  border:
                    t.anchor.kind === 'pdf-image'
                      ? '1.5px dashed rgba(245, 158, 11, 0.85)'
                      : 'none',
                  borderBottom:
                    t.anchor.kind === 'pdf-text' ? '2px solid rgba(245, 158, 11, 0.9)' : undefined,
                  borderRadius: '3px',
                  pointerEvents: 'none'
                }}
              />
            ))}

            <button
              type="button"
              data-sideq-badge={t.id}
              className={isLoading ? 'sideq-dot-pulse' : undefined}
              title={
                isLoading
                  ? 'Side Question đang trả lời — bấm để xem'
                  : 'Side Question — bấm để đọc hoặc phóng to'
              }
              onClick={(e) => {
                e.stopPropagation()
                openPopover(t.id, toAnchorBoxRect(e.currentTarget.getBoundingClientRect()))
              }}
              style={{
                position: 'absolute',
                left: `calc(${Math.min(0.96, anchorRect.x + anchorRect.w) * 100}% + 2px)`,
                top: `calc(${Math.max(0.01, anchorRect.y) * 100}% - 10px)`,
                transform: 'translateX(-50%)',
                pointerEvents: 'auto',
                zIndex: 8,
                padding: '1px 7px',
                borderRadius: '999px',
                border: isOpen ? '2px solid #ffffff' : '1px solid rgba(0,0,0,0.35)',
                background: badgeBg,
                color: badgeColor,
                fontSize: '11px',
                fontWeight: 800,
                lineHeight: 1.25,
                letterSpacing: '0.5px',
                cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.45)'
              }}
            >
              •••
            </button>
          </React.Fragment>
        )
      })}
    </>
  )
}
