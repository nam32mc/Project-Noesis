import React, { useState, useEffect, useRef } from 'react'
import { Sparkles, Code2, Eye, RotateCcw, Download, Copy, Check, Wrench, Loader2 } from 'lucide-react'
import type { VisualLesson } from '@shared/types'
import { ipc } from '../../lib/ipc'
import { useWorkspaceStore } from '../../stores/workspaceStore'
import { useUiStore } from '../../stores/uiStore'
import { FOCUS_CHAT_EVENT } from '../../hooks/useGlobalShortcuts'
import { VisualSpecRenderer } from './visual/VisualSpecRenderer'

interface LessonViewerProps {
  lessonId: string
  active: boolean
}

export const LessonViewer: React.FC<LessonViewerProps> = ({ lessonId, active }) => {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [viewMode, setViewMode] = useState<'preview' | 'code'>('preview')
  const [reloadNonce, setReloadNonce] = useState<number>(0)
  const [lesson, setLesson] = useState<VisualLesson | null>(null)
  const [saving, setSaving] = useState<boolean>(false)
  const [fixing, setFixing] = useState<boolean>(false)
  const [runtimeError, setRuntimeError] = useState<string | null>(null)
  const [copied, setCopied] = useState<boolean>(false)

  useEffect(() => {
    let cancelled = false
    void ipc('lesson:get', { lessonId })
      .then((res) => {
        if (!cancelled) {
          setLesson(res)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLesson(null)
        }
      })
    return () => {
      cancelled = true
    }
  }, [lessonId])

  // Nhận thông báo lỗi runtime và chuyển tiếp phím tắt từ bên trong iframe bài giảng
  useEffect(() => {
    const onMessage = (e: MessageEvent): void => {
      if (iframeRef.current && e.source && e.source !== iframeRef.current.contentWindow) return
      const data = e.data as {
        type?: string
        message?: string
        key?: string
        shiftKey?: boolean
      } | null
      if (!data) return

      if (data.type === 'noesis:lesson-error' && typeof data.message === 'string') {
        setRuntimeError(data.message)
        return
      }

      if (!active || data.type !== 'noesis:lesson-shortcut' || !data.key) return

      const key = data.key.toLowerCase()
      if (key === 'w') {
        useWorkspaceStore.getState().closeTab(`lesson:${lessonId}`)
      } else if (key === 'k') {
        window.dispatchEvent(new Event(FOCUS_CHAT_EVENT))
      } else if (key === 'b') {
        useUiStore.getState().toggleSidebar()
      } else if (key === 'o') {
        void useWorkspaceStore.getState().openFolder()
      } else if (data.key === 'Tab') {
        const { openTabs, activeFileId, setActive } = useWorkspaceStore.getState()
        if (openTabs.length < 2 || !activeFileId) return
        const idx = openTabs.findIndex((t) => t.fileId === activeFileId)
        if (idx === -1) return
        const next = data.shiftKey
          ? (idx - 1 + openTabs.length) % openTabs.length
          : (idx + 1) % openTabs.length
        setActive(openTabs[next].fileId)
      }
    }

    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [active, lessonId])

  const handleFixError = async (): Promise<void> => {
    if (fixing || !runtimeError) return
    setFixing(true)
    try {
      const updated = await ipc('lesson:fixHtml', { lessonId, errorMessage: runtimeError })
      setLesson(updated)
      setRuntimeError(null)
      setReloadNonce((n) => n + 1)
      useUiStore.getState().addToast('success', 'Đã sửa lỗi bài giảng và tải lại')
    } catch (err) {
      useUiStore
        .getState()
        .addToast('error', err instanceof Error ? err.message : 'Không thể tự sửa lỗi bài giảng')
    } finally {
      setFixing(false)
    }
  }

  const handleSaveHtml = async (): Promise<void> => {
    if (saving) return
    setSaving(true)
    try {
      const res = await ipc('lesson:saveHtml', { lessonId })
      if (res.savedPath) {
        useUiStore.getState().addToast('success', `Đã lưu bài giảng HTML: ${res.savedPath}`)
      }
    } catch (err) {
      useUiStore
        .getState()
        .addToast('error', err instanceof Error ? err.message : 'Không thể lưu file HTML')
    } finally {
      setSaving(false)
    }
  }

  const handleCopyCode = (): void => {
    const payload = lesson?.spec ? JSON.stringify(lesson.spec, null, 2) : lesson?.html
    if (!payload) return
    void navigator.clipboard.writeText(payload)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const isSpecLesson = Boolean(lesson?.spec)
  const title = lesson?.title || 'Bài giảng trực quan'

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: '#1e1e1e',
        overflow: 'hidden'
      }}
    >
      {/* Toolbar cao 36px đồng bộ với các viewer khác */}
      <div
        style={{
          height: '36px',
          background: 'var(--bg-sidebar)',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 12px',
          gap: '8px',
          userSelect: 'none',
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          <Sparkles size={14} style={{ color: '#f59e0b', flexShrink: 0 }} />
          <span
            title={title}
            style={{
              fontSize: '12px',
              fontWeight: 600,
              color: 'var(--text-strong)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}
          >
            {title}
          </span>
          <span
            style={{
              fontSize: '10px',
              padding: '1px 6px',
              borderRadius: '10px',
              background: isSpecLesson ? 'rgba(16, 185, 129, 0.14)' : 'var(--bg-hover)',
              color: isSpecLesson ? '#34d399' : 'var(--text-muted)',
              border: isSpecLesson ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid var(--border)',
              flexShrink: 0
            }}
          >
            {isSpecLesson ? 'Engine Offline (SQLite)' : 'HTML (SQLite)'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
          <button
            type="button"
            title={
              viewMode === 'preview'
                ? isSpecLesson
                  ? 'Xem đặc tả JSON'
                  : 'Xem mã nguồn HTML'
                : 'Xem giao diện trực quan'
            }
            onClick={() => setViewMode((m) => (m === 'preview' ? 'code' : 'preview'))}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              background: viewMode === 'code' ? 'var(--bg-active)' : 'transparent',
              border: '1px solid var(--border)',
              borderRadius: '4px',
              padding: '3px 8px',
              fontSize: '11px',
              color: 'var(--text)',
              cursor: 'pointer'
            }}
          >
            {viewMode === 'preview' ? <Code2 size={13} /> : <Eye size={13} />}
            <span>{viewMode === 'preview' ? (isSpecLesson ? 'Spec JSON' : 'Mã HTML') : 'Trực quan'}</span>
          </button>

          <button
            type="button"
            title="Đặt lại trạng thái ban đầu của bài giảng"
            onClick={() => {
              setRuntimeError(null)
              setReloadNonce((n) => n + 1)
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              background: 'transparent',
              border: '1px solid var(--border)',
              borderRadius: '4px',
              padding: '3px 8px',
              fontSize: '11px',
              color: 'var(--text)',
              cursor: 'pointer'
            }}
          >
            <RotateCcw size={13} />
            <span>Đặt lại</span>
          </button>

          {runtimeError && (
            <button
              type="button"
              title={`Nhờ AI tự sửa lỗi: ${runtimeError}`}
              disabled={fixing}
              onClick={() => void handleFixError()}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                background: 'rgba(241, 76, 76, 0.18)',
                border: '1px solid var(--danger)',
                borderRadius: '4px',
                padding: '3px 8px',
                fontSize: '11px',
                fontWeight: 500,
                color: '#ffb4b4',
                cursor: fixing ? 'default' : 'pointer',
                opacity: fixing ? 0.65 : 1
              }}
            >
              {fixing ? <Loader2 size={13} className="animate-spin" /> : <Wrench size={13} />}
              <span>{fixing ? 'Đang sửa...' : 'Sửa lỗi nhanh'}</span>
            </button>
          )}

          <button
            type="button"
            title="Lưu một bản HTML độc lập ra máy tính"
            disabled={saving || !lesson}
            onClick={() => void handleSaveHtml()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              background: 'var(--accent)',
              border: 'none',
              borderRadius: '4px',
              padding: '4px 10px',
              fontSize: '11px',
              fontWeight: 500,
              color: '#ffffff',
              cursor: saving || !lesson ? 'default' : 'pointer',
              opacity: saving || !lesson ? 0.6 : 1
            }}
          >
            <Download size={13} />
            <span>{saving ? 'Đang lưu...' : isSpecLesson ? 'Lưu Spec JSON...' : 'Lưu file HTML...'}</span>
          </button>
        </div>
      </div>

      {/* Vùng hiển thị chính */}
      <div style={{ flex: 1, minHeight: 0, position: 'relative', overflow: 'hidden' }}>
        {viewMode === 'preview' ? (
          lesson?.spec ? (
            <VisualSpecRenderer key={`${lessonId}-${reloadNonce}`} spec={lesson.spec} />
          ) : (
            <iframe
              ref={iframeRef}
              key={`${lessonId}-${reloadNonce}`}
              title={title}
              sandbox="allow-scripts"
              src={`noesis-lesson://lesson/${encodeURIComponent(lessonId)}?v=${reloadNonce}`}
              style={{
                width: '100%',
                height: '100%',
                border: 'none',
                display: 'block',
                background: '#1e1e1e'
              }}
            />
          )
        ) : (
          <div
            style={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              background: '#1e1e1e'
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                padding: '6px 12px',
                borderBottom: '1px solid var(--border)',
                background: 'var(--bg-card)'
              }}
            >
              <button
                type="button"
                onClick={handleCopyCode}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: 'transparent',
                  border: '1px solid var(--border)',
                  borderRadius: '4px',
                  padding: '3px 8px',
                  fontSize: '11px',
                  color: 'var(--text)',
                  cursor: 'pointer'
                }}
              >
                {copied ? (
                  <Check size={12} style={{ color: 'var(--success)' }} />
                ) : (
                  <Copy size={12} />
                )}
                <span>{copied ? 'Đã sao chép' : isSpecLesson ? 'Sao chép Spec JSON' : 'Sao chép mã HTML'}</span>
              </button>
            </div>
            <pre
              style={{
                flex: 1,
                margin: 0,
                padding: '14px',
                overflow: 'auto',
                fontFamily: 'var(--font-mono)',
                fontSize: '12px',
                lineHeight: '1.5',
                color: '#d4d4d4',
                userSelect: 'text'
              }}
            >
              <code>
                {lesson?.spec
                  ? JSON.stringify(lesson.spec, null, 2)
                  : lesson?.html || '// Không tìm thấy mã nguồn bài giảng'}
              </code>
            </pre>
          </div>
        )}
      </div>
    </div>
  )
}
