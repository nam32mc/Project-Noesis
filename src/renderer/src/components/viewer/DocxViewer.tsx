import React, { useState, useEffect, useRef, useCallback } from 'react'
import DOMPurify from 'dompurify'
import { Loader2, AlertCircle } from 'lucide-react'
import { ipc } from '../../lib/ipc'
import { useWorkspaceStore } from '../../stores/workspaceStore'

interface DocxViewerProps {
  fileId: string
  active: boolean
}

export const DocxViewer: React.FC<DocxViewerProps> = ({ fileId, active }) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const pendingJump = useWorkspaceStore((s) => s.pendingJump)
  const clearJump = useWorkspaceStore((s) => s.clearJump)

  const [html, setHtml] = useState<string | null>(null)
  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const hasLoadedRef = useRef<boolean>(false)

  const loadDocx = useCallback(async () => {
    if (hasLoadedRef.current) return
    hasLoadedRef.current = true
    setLoading(true)
    setError(null)

    try {
      const res = await ipc('file:getDocxHtml', { fileId })
      const cleanHtml = DOMPurify.sanitize(res.html)
      setHtml(cleanHtml)
    } catch (err) {
      console.error('Failed to load DOCX:', err)
      setError(err instanceof Error ? err.message : 'Không thể tải tệp DOCX')
    } finally {
      setLoading(false)
    }
  }, [fileId])

  useEffect(() => {
    if (active && !hasLoadedRef.current) {
      loadDocx()
    }
  }, [active, loadDocx])

  // Xử lý pendingJump: highlight các đoạn data-block và scroll tới đoạn đầu tiên
  useEffect(() => {
    if (!active || !html || !containerRef.current) return
    if (!pendingJump || pendingJump.fileId !== fileId) return
    if (pendingJump.locator.kind !== 'docx') return

    const { blockIdxs } = pendingJump.locator

    // Xóa các highlight .hl cũ
    const oldHls = containerRef.current.querySelectorAll('.hl')
    oldHls.forEach((el) => el.classList.remove('hl'))

    let firstEl: HTMLElement | null = null

    for (const idx of blockIdxs) {
      const el = containerRef.current.querySelector(`[data-block="${idx}"]`) as HTMLElement | null
      if (el) {
        el.classList.add('hl')
        if (!firstEl) {
          firstEl = el
        }
      }
    }

    if (firstEl) {
      firstEl.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }

    clearJump()
  }, [pendingJump, html, active, fileId, clearJump])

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
        <span style={{ fontSize: '12px' }}>Đang nạp tài liệu Word (.docx)...</span>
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
        <div style={{ fontSize: '13px', fontWeight: 500 }}>Lỗi tải tệp DOCX</div>
        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{error}</div>
        <button
          type="button"
          onClick={() => {
            hasLoadedRef.current = false
            loadDocx()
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
        padding: '32px 20px',
        boxSizing: 'border-box'
      }}
    >
      <style>{`
        .docx-page {
          background-color: #ffffff;
          color: #1a1a1a;
          width: 100%;
          max-width: 860px;
          min-height: calc(100% - 32px);
          margin: 0 auto 32px auto;
          padding: 56px 64px;
          border-radius: 4px;
          box-shadow: 0 4px 24px rgba(0, 0, 0, 0.45);
          user-select: text;
          line-height: 1.65;
          font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
          font-size: 14.5px;
          box-sizing: border-box;
          overflow-wrap: break-word;
          word-break: break-word;
        }
        .docx-page p, .docx-page span, .docx-page div {
          color: #1a1a1a;
        }
        .docx-page h1, .docx-page h2, .docx-page h3, .docx-page h4 {
          color: #111111;
          margin-top: 1.4em;
          margin-bottom: 0.6em;
          font-weight: 600;
          line-height: 1.3;
        }
        .docx-page h1 { font-size: 22px; border-bottom: 1px solid #e5e5e5; padding-bottom: 6px; }
        .docx-page h2 { font-size: 18px; }
        .docx-page h3 { font-size: 16px; }
        .docx-page p {
          margin-bottom: 1em;
        }
        .docx-page table {
          border-collapse: collapse;
          width: 100%;
          margin: 16px 0;
          color: #1a1a1a;
        }
        .docx-page th, .docx-page td {
          border: 1px solid #cccccc;
          padding: 8px 12px;
          text-align: left;
          color: #1a1a1a;
          background-color: #ffffff;
        }
        .docx-page th {
          background-color: #f5f5f5;
          font-weight: 600;
        }
        .docx-page img {
          max-width: 100%;
          height: auto;
          display: block;
          margin: 16px auto;
        }
        .docx-page blockquote {
          border-left: 4px solid #007acc;
          margin: 16px 0;
          padding: 8px 16px;
          background-color: #f9f9f9;
          color: #444444;
        }
        .docx-page ul, .docx-page ol {
          padding-left: 24px;
          margin-bottom: 1em;
        }
        .docx-page .hl {
          background-color: #fff176 !important;
          outline: 2px solid #fbc02d;
          border-radius: 2px;
          transition: background-color 0.3s ease;
        }
      `}</style>

      <div
        className="docx-page"
        dangerouslySetInnerHTML={{ __html: html || '<p>(Tài liệu trống)</p>' }}
      />
    </div>
  )
}
