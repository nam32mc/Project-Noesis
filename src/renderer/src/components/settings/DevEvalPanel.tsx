import React, { useEffect, useState } from 'react'
import { FlaskConical } from 'lucide-react'
import { ipc } from '../../lib/ipc'
import { useWorkspaceStore } from '../../stores/workspaceStore'
import { useUiStore } from '../../stores/uiStore'
import type { RetrievalMode } from '@shared/types'

// Panel đánh giá chỉ hiện ở dev (plan W10-T2). Cần workspace đã index + LM Studio bật.
export const DevEvalPanel: React.FC = () => {
  const workspace = useWorkspaceStore((s) => s.workspace)
  const addToast = useUiStore((s) => s.addToast)
  const [modes, setModes] = useState<Record<RetrievalMode, boolean>>({
    bm25: true,
    vector: true,
    hybrid: true
  })
  const [withRerank, setWithRerank] = useState(false)
  const [withGeneration, setWithGeneration] = useState(false)
  const [limit, setLimit] = useState('10')
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number; message: string } | null>(
    null
  )
  const [reportPath, setReportPath] = useState<string | null>(null)

  useEffect(() => {
    const unsub = window.noesis.on('eval:progress', (p) => setProgress(p))
    return () => {
      unsub()
    }
  }, [])

  const run = async (): Promise<void> => {
    if (!workspace) {
      addToast('warning', 'Chưa mở workspace')
      return
    }
    const selected = (Object.keys(modes) as RetrievalMode[]).filter((m) => modes[m])
    if (selected.length === 0) {
      addToast('warning', 'Chọn ít nhất một mode truy vấn')
      return
    }
    setRunning(true)
    setProgress(null)
    setReportPath(null)
    try {
      const n = parseInt(limit, 10)
      const res = await ipc('eval:run', {
        workspaceId: workspace.id,
        modes: selected,
        withRerank,
        withGeneration,
        ...(Number.isFinite(n) && n > 0 ? { limit: n } : {})
      })
      setReportPath(res.reportPath)
      addToast('success', 'Chạy đánh giá xong!')
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Lỗi chạy đánh giá')
    } finally {
      setRunning(false)
    }
  }

  const labelStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '12px',
    cursor: 'pointer'
  }

  return (
    <div
      style={{
        background: 'var(--bg-card)',
        borderRadius: 'var(--radius)',
        padding: '16px',
        marginTop: '16px',
        border: '1px dashed var(--border)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
        <FlaskConical size={16} color="var(--warning, #e6a700)" />
        <span style={{ fontWeight: 600, color: 'var(--text-strong)' }}>
          Đánh giá retrieval (DEV)
        </span>
      </div>
      <p style={{ margin: '0 0 10px 0', fontSize: '11px', color: 'var(--text-muted)' }}>
        Đọc eval/golden_set.json; cần workspace đã Index và LM Studio đang bật. Metric sinh tốn
        nhiều lượt gọi — dùng limit nhỏ khi thử.
      </p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', marginBottom: '10px' }}>
        {(Object.keys(modes) as RetrievalMode[]).map((m) => (
          <label key={m} style={labelStyle}>
            <input
              type="checkbox"
              checked={modes[m]}
              onChange={(e) => setModes({ ...modes, [m]: e.target.checked })}
            />
            {m}
          </label>
        ))}
        <label style={labelStyle}>
          <input
            type="checkbox"
            checked={withRerank}
            onChange={(e) => setWithRerank(e.target.checked)}
          />
          kèm rerank
        </label>
        <label style={labelStyle}>
          <input
            type="checkbox"
            checked={withGeneration}
            onChange={(e) => setWithGeneration(e.target.checked)}
          />
          kèm metric sinh
        </label>
        <label style={labelStyle}>
          limit
          <input
            type="number"
            min={1}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            style={{
              width: '52px',
              padding: '3px 6px',
              background: 'var(--bg-input)',
              border: '1px solid var(--border)',
              borderRadius: '4px',
              fontSize: '12px'
            }}
          />
        </label>
      </div>

      <button
        type="button"
        onClick={() => void run()}
        disabled={running}
        style={{
          padding: '6px 14px',
          background: running ? 'var(--bg-hover)' : 'var(--accent)',
          border: 'none',
          borderRadius: 'var(--radius)',
          color: running ? 'var(--text-muted)' : '#fff',
          cursor: running ? 'not-allowed' : 'pointer',
          fontSize: '12px',
          fontWeight: 500
        }}
      >
        {running ? 'Đang chạy…' : 'Chạy đánh giá'}
      </button>

      {progress && (
        <div style={{ marginTop: '10px', fontSize: '12px', color: 'var(--text-muted)' }}>
          <div style={{ marginBottom: '4px' }}>{progress.message}</div>
          <div
            style={{
              height: '6px',
              background: 'var(--bg-input)',
              borderRadius: '3px',
              overflow: 'hidden'
            }}
          >
            <div
              style={{
                width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 0}%`,
                height: '100%',
                background: 'var(--accent)',
                transition: 'width 0.3s ease'
              }}
            />
          </div>
        </div>
      )}

      {reportPath && (
        <div style={{ marginTop: '8px', fontSize: '11px', fontFamily: 'monospace', opacity: 0.8 }}>
          Báo cáo: {reportPath}
        </div>
      )}
    </div>
  )
}
