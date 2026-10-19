import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Loader2, AlertCircle } from 'lucide-react'
import {
  ReactPptxViewer,
  PptxViewerController,
  setWasmSource
} from '@extend-ai/react-pptx'
import '@extend-ai/react-pptx/styles.css'
import wasmUrl from '@extend-ai/react-pptx/pptx_wasm_bg.wasm?url'
import { ipc } from '../../lib/ipc'
import { useWorkspaceStore } from '../../stores/workspaceStore'

// Cấu hình URL Wasm cho Vite / Electron
if (typeof wasmUrl === 'string' && wasmUrl) {
  try {
    setWasmSource(wasmUrl)
  } catch {
    // Bỏ qua nếu đã được cấu hình trước đó
  }
}

interface PptxViewerProps {
  fileId: string
  active: boolean
}

export const PptxViewer: React.FC<PptxViewerProps> = ({ fileId, active }) => {
  const controllerRef = useRef<PptxViewerController | null>(null)
  const [data, setData] = useState<Uint8Array | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [highlightNonce, setHighlightNonce] = useState<number | null>(null)

  const pendingJump = useWorkspaceStore((s) => s.pendingJump)
  const clearJump = useWorkspaceStore((s) => s.clearJump)

  // Nạp dữ liệu tệp nhị phân từ IPC
  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const bytes = await ipc('file:readBinary', { fileId })
      setData(bytes)
    } catch (err) {
      console.error('Không thể đọc tệp PPTX:', err)
      setError(err instanceof Error ? err.message : 'Lỗi khi đọc tệp PPTX')
    } finally {
      setLoading(false)
    }
  }, [fileId])

  useEffect(() => {
    if (active && !data) {
      void loadData()
    }
  }, [active, data, loadData])

  // Xử lý pendingJump: click vào trích dẫn AI nhảy đến slide chỉ định
  useEffect(() => {
    if (!active || !controllerRef.current || !data) return
    if (!pendingJump || pendingJump.fileId !== fileId) return
    if (pendingJump.locator.kind !== 'pptx') return

    const targetSlide = pendingJump.locator.slide
    // Chuyển slide (0-based index trong PptxViewerController)
    void controllerRef.current.goToSlide(Math.max(0, targetSlide - 1))
    setHighlightNonce(pendingJump.nonce)

    const timer = setTimeout(() => {
      setHighlightNonce(null)
    }, 2500)

    clearJump()
    return () => clearTimeout(timer)
  }, [pendingJump, active, fileId, data, clearJump])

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
          color: 'var(--text-muted)',
          background: '#1a1a1a'
        }}
      >
        <Loader2 size={28} className="animate-spin" />
        <span style={{ fontSize: '13px' }}>Đang nạp trình chiếu PowerPoint...</span>
      </div>
    )
  }

  if (error || !data) {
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
          textAlign: 'center',
          background: '#1a1a1a'
        }}
      >
        <AlertCircle size={36} />
        <div style={{ fontSize: '14px', fontWeight: 600 }}>Lỗi tải tệp PPTX</div>
        <div style={{ fontSize: '12px', color: 'var(--text-muted)', maxWidth: '420px' }}>
          {error || 'Không thể đọc nội dung tệp'}
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          style={{
            background: 'var(--bg-card)',
            color: 'var(--text)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius)',
            padding: '6px 16px',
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
      className="noesis-pptx-wrapper"
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        background: '#181818',
        boxShadow: highlightNonce
          ? 'inset 0 0 0 3px #ffcc00, 0 0 20px rgba(255, 204, 0, 0.5)'
          : 'none',
        transition: 'box-shadow 0.3s ease'
      }}
    >
      <style>{`
        .noesis-pptx-wrapper .rpv-root {
          --rpv-ink: #dddddd;
          --rpv-paper: #1e1e1e;
          --rpv-panel: #252526;
          --rpv-rule: #333333;
          --rpv-accent: #007acc;
          --rpv-height: 100%;
          width: 100%;
          height: 100%;
          border: none;
          display: flex;
          flex-direction: column;
          font-family: inherit;
        }
        .noesis-pptx-wrapper .rpv-toolbar {
          background: #252526;
          border-bottom: 1px solid #333333;
          color: #cccccc;
          min-height: 40px;
          height: 40px;
          padding: 0 14px;
        }
        .noesis-pptx-wrapper .rpv-toolbar button:hover:not(:disabled) {
          background: #383838;
          color: #ffffff;
        }
        .noesis-pptx-wrapper .rpv-toolbar button:disabled {
          opacity: 0.25;
        }
        .noesis-pptx-wrapper .rpv-workspace {
          flex: 1;
          min-height: 0;
          max-height: none;
          height: calc(100% - 40px);
        }
        .noesis-pptx-wrapper .rpv-stage {
          background: #181818;
          flex: 1;
          min-height: 0;
        }
        .noesis-pptx-wrapper .rpv-viewport {
          background: #181818;
          padding: 24px;
        }
        .noesis-pptx-wrapper .rpv-filmstrip {
          background: #202020;
          border-right: 1px solid #333333;
          width: 170px;
          flex: 0 0 170px;
          padding: 16px 12px 28px;
        }
        .noesis-pptx-wrapper .rpv-thumbnail__number {
          color: #888888;
          font-size: 11px;
        }
        .noesis-pptx-wrapper .rpv-thumbnail__canvas {
          background: #ffffff;
          border: 1px solid #3c3c3c;
          border-radius: 4px;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
        }
        .noesis-pptx-wrapper .rpv-thumbnail[data-active] .rpv-thumbnail__canvas {
          border: 2px solid #007acc;
          box-shadow: 0 0 12px rgba(0, 122, 204, 0.55);
        }
      `}</style>
      <ReactPptxViewer
        ref={controllerRef}
        source={data}
        showThumbnails={true}
        showToolbar={true}
        defaultZoom="fit-width"
        mode="continuous"
        onError={(err) => {
          console.error('Lỗi khi hiển thị slide PPTX:', err)
          setError(err.message || 'Lỗi khi hiển thị slide')
        }}
      />
    </div>
  )
}

