import React, { useState, useEffect } from 'react'
import { Play, Pause, SkipBack, SkipForward, ChevronLeft, ChevronRight, Lightbulb } from 'lucide-react'
import type { AlgoStepperSpec } from '@shared/visual-spec'
import { MathText } from './MathText'

interface AlgoStepperViewProps {
  spec: AlgoStepperSpec
}

function fmtNum(v: number | string): string {
  if (typeof v === 'string') return v
  if (Math.abs(v) < 1e-9) return '0'
  return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/\.?0+$/, '')
}

export const AlgoStepperView: React.FC<AlgoStepperViewProps> = ({ spec }) => {
  const [stepIdx, setStepIdx] = useState(0)
  const [playing, setPlaying] = useState(false)

  const total = spec.steps.length
  const safeIdx = Math.min(Math.max(stepIdx, 0), Math.max(0, total - 1))
  const step = spec.steps[safeIdx]

  useEffect(() => {
    if (!playing || safeIdx >= total - 1) return
    const timer = setTimeout(() => {
      const next = Math.min(safeIdx + 1, total - 1)
      setStepIdx(next)
      if (next >= total - 1) {
        setPlaying(false)
      }
    }, 1400)
    return () => clearTimeout(timer)
  }, [playing, safeIdx, total])

  const pointerEntries = step?.pointers ? Object.entries(step.pointers) : []
  const metricEntries = step?.metrics ? Object.entries(step.metrics) : []
  const highlightSet = new Set(step?.highlightIndices ?? [])
  const hasAnyPivot = spec.steps.some((s) => Boolean(s.pivotCell))
  const pivotRow = step?.pivotCell?.[0]
  const resolvedTargetRow =
    step?.targetRow ??
    (step?.highlightRow !== undefined && step.highlightRow !== pivotRow
      ? step.highlightRow
      : undefined)
  const resolvedPivotRow =
    pivotRow ?? (step?.targetRow !== undefined ? step.highlightRow : undefined)

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'auto',
        padding: '16px',
        gap: '14px',
        background: '#1e1e1e',
        color: '#e5e7eb',
        fontSize: '13px'
      }}
    >
      {/* Header */}
      <div>
        <h3 style={{ margin: 0, fontSize: '16px', color: '#f3f4f6', fontWeight: 600 }}>
          {spec.title}
        </h3>
        {spec.subtitle && (
          <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#9ca3af' }}>
            <MathText text={spec.subtitle} />
          </p>
        )}
      </div>

      {/* Deterministic Timeline Controls (VisuAlgo / Python Tutor style) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '8px',
          padding: '10px 12px',
          background: '#252526',
          border: '1px solid #3c3c3c',
          borderRadius: '8px'
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <button
            type="button"
            title="Về bước đầu"
            onClick={() => {
              setPlaying(false)
              setStepIdx(0)
            }}
            disabled={safeIdx === 0}
            style={ctrlBtnStyle(safeIdx === 0)}
          >
            <SkipBack size={14} />
          </button>
          <button
            type="button"
            title="Bước lùi (Step Back)"
            onClick={() => {
              setPlaying(false)
              setStepIdx((i) => Math.max(0, i - 1))
            }}
            disabled={safeIdx === 0}
            style={ctrlBtnStyle(safeIdx === 0)}
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            title={playing ? 'Tạm dừng' : 'Chạy tự động'}
            onClick={() => {
              if (!playing && safeIdx >= total - 1) setStepIdx(0)
              setPlaying((p) => !p)
            }}
            style={{
              ...ctrlBtnStyle(false),
              background: playing ? '#b45309' : '#2563eb',
              borderColor: playing ? '#d97706' : '#3b82f6',
              color: '#ffffff',
              padding: '5px 12px'
            }}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
            <span>{playing ? 'Tạm dừng' : 'Chạy'}</span>
          </button>
          <button
            type="button"
            title="Bước tiếp (Step Forward)"
            onClick={() => {
              setPlaying(false)
              setStepIdx((i) => Math.min(total - 1, i + 1))
            }}
            disabled={safeIdx >= total - 1}
            style={ctrlBtnStyle(safeIdx >= total - 1)}
          >
            <ChevronRight size={15} />
          </button>
          <button
            type="button"
            title="Đến bước cuối"
            onClick={() => {
              setPlaying(false)
              setStepIdx(total - 1)
            }}
            disabled={safeIdx >= total - 1}
            style={ctrlBtnStyle(safeIdx >= total - 1)}
          >
            <SkipForward size={14} />
          </button>
        </div>

        <input
          type="range"
          min={0}
          max={Math.max(0, total - 1)}
          step={1}
          value={safeIdx}
          onChange={(e) => {
            setPlaying(false)
            setStepIdx(Number(e.target.value))
          }}
          style={{ flex: 1, minWidth: '120px', accentColor: '#3b82f6', cursor: 'pointer' }}
        />

        <span
          style={{
            fontSize: '12px',
            fontWeight: 600,
            color: '#93c5fd',
            background: 'rgba(59, 130, 246, 0.14)',
            padding: '3px 9px',
            borderRadius: '999px',
            whiteSpace: 'nowrap'
          }}
        >
          Bước {safeIdx + 1} / {total}
        </span>
      </div>

      {/* Main Split: Data State (Matrix / Array) + Pseudocode & Metrics */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: spec.pseudocode.length > 0 ? 'minmax(0, 1.35fr) minmax(220px, 1fr)' : '1fr',
          gap: '12px',
          alignItems: 'start'
        }}
      >
        {/* Left: Data Structure Play Area */}
        <div
          style={{
            background: '#252526',
            border: '1px solid #3c3c3c',
            borderRadius: '8px',
            padding: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px'
          }}
        >
          <div style={{ fontSize: '13px', fontWeight: 600, color: '#f59e0b' }}>
            <MathText text={step.label} />
          </div>

          {/* Matrix View (Gauss-Jordan / Cholesky / Jacobi / Linear Systems) */}
          {step.matrix && step.matrix.length > 0 && (
            <div style={{ overflowX: 'auto' }}>
              <div
                style={{
                  display: 'inline-block',
                  padding: '8px 12px',
                  borderLeft: '2px solid #6b7280',
                  borderRight: '2px solid #6b7280',
                  borderRadius: '6px',
                  background: '#1a1b1e'
                }}
              >
                <table style={{ borderCollapse: 'separate', borderSpacing: '6px 5px' }}>
                  <tbody>
                    {step.matrix.map((row, rIdx) => {
                      const isPivotRow = resolvedPivotRow === rIdx
                      const isTargetRow = resolvedTargetRow === rIdx
                      const augCols = step.augmentedCols ?? 0
                      const splitAt = augCols > 0 ? row.length - augCols : -1
                      return (
                        <tr key={rIdx}>
                          <td
                            style={{
                              fontSize: '11px',
                              color: isPivotRow ? '#60a5fa' : isTargetRow ? '#fbbf24' : '#6b7280',
                              fontWeight: 600,
                              paddingRight: '6px',
                              fontFamily: 'monospace'
                            }}
                          >
                            R{rIdx + 1}
                          </td>
                          {row.map((val, cIdx) => {
                            const isPivot =
                              step.pivotCell?.[0] === rIdx && step.pivotCell?.[1] === cIdx
                            const bg = isPivot
                              ? 'rgba(16, 185, 129, 0.28)'
                              : isPivotRow
                                ? 'rgba(59, 130, 246, 0.16)'
                                : isTargetRow
                                  ? 'rgba(245, 158, 11, 0.16)'
                                  : '#26282e'
                            const border = isPivot
                              ? '1.5px solid #10b981'
                              : isPivotRow
                                ? '1px solid rgba(59, 130, 246, 0.45)'
                                : isTargetRow
                                  ? '1px solid rgba(245, 158, 11, 0.45)'
                                  : '1px solid #353840'
                            return (
                              <td
                                key={cIdx}
                                style={{
                                  minWidth: '54px',
                                  textAlign: 'center',
                                  padding: '6px 8px',
                                  borderRadius: '5px',
                                  background: bg,
                                  border,
                                  color: isPivot ? '#6ee7b7' : '#f3f4f6',
                                  fontWeight: isPivot ? 700 : 500,
                                  fontFamily: 'Consolas, monospace',
                                  fontSize: '13px',
                                  borderLeft:
                                    splitAt === cIdx ? '2px dashed #60a5fa' : border
                                }}
                              >
                                {fmtNum(val)}
                              </td>
                            )
                          })}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '12px',
                  marginTop: '8px',
                  fontSize: '11px',
                  color: '#9ca3af'
                }}
              >
                {hasAnyPivot && (
                  <>
                    <span>
                      <span style={{ color: '#10b981' }}>■</span> Phần tử trụ (Pivot)
                    </span>
                    <span>
                      <span style={{ color: '#60a5fa' }}>■</span> Hàng trụ
                    </span>
                  </>
                )}
                <span>
                  <span style={{ color: '#fbbf24' }}>■</span> Hàng đang biến đổi
                </span>
              </div>
            </div>
          )}

          {/* Array / Pointers View (Sorting / Searching / DP) */}
          {step.array && step.array.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'flex-start' }}>
              {step.array.map((item, idx) => {
                const isHl = highlightSet.has(idx)
                const activePtrs = pointerEntries.filter(([, pIdx]) => pIdx === idx)
                return (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <span style={{ fontSize: '10px', color: '#6b7280', fontFamily: 'monospace' }}>
                      [{idx}]
                    </span>
                    <div
                      style={{
                        minWidth: '44px',
                        height: '40px',
                        padding: '0 8px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: '6px',
                        background: isHl ? 'rgba(245, 158, 11, 0.22)' : '#1a1b1e',
                        border: isHl ? '1.5px solid #f59e0b' : '1px solid #3c3c3c',
                        color: isHl ? '#fde68a' : '#f3f4f6',
                        fontWeight: 700,
                        fontFamily: 'Consolas, monospace'
                      }}
                    >
                      {fmtNum(item)}
                    </div>
                    {activePtrs.length > 0 && (
                      <div style={{ display: 'flex', gap: '3px', flexWrap: 'wrap' }}>
                        {activePtrs.map(([name]) => (
                          <span
                            key={name}
                            style={{
                              fontSize: '10px',
                              fontWeight: 700,
                              padding: '1px 5px',
                              borderRadius: '4px',
                              background: 'rgba(59, 130, 246, 0.2)',
                              color: '#93c5fd',
                              fontFamily: 'monospace'
                            }}
                          >
                            {name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {/* Step Explanation */}
          <div
            style={{
              padding: '10px 12px',
              background: 'rgba(16, 185, 129, 0.08)',
              borderLeft: '3px solid #10b981',
              borderRadius: '0 6px 6px 0',
              fontSize: '12.5px',
              lineHeight: 1.55,
              color: '#d1fae5'
            }}
          >
            <MathText text={step.explanation} />
          </div>

          {/* Live Metrics / Invariants */}
          {metricEntries.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {metricEntries.map(([k, v]) => (
                <div
                  key={k}
                  style={{
                    padding: '6px 10px',
                    background: '#1a1b1e',
                    border: '1px solid #3c3c3c',
                    borderRadius: '6px',
                    fontSize: '12px'
                  }}
                >
                  <span style={{ color: '#9ca3af' }}>{k}: </span>
                  <strong style={{ color: '#e5e7eb', fontFamily: 'Consolas, monospace' }}>
                    <MathText text={fmtNum(v)} />
                  </strong>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Highlighted Pseudocode */}
        {spec.pseudocode.length > 0 && (
          <div
            style={{
              background: '#252526',
              border: '1px solid #3c3c3c',
              borderRadius: '8px',
              padding: '12px'
            }}
          >
            <div
              style={{
                fontSize: '11px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: '#9ca3af',
                marginBottom: '8px'
              }}
            >
              Mã giả / Các bước thuật toán
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {spec.pseudocode.map((line, idx) => {
                const active = step.activeLine === idx
                return (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      gap: '8px',
                      padding: '4px 8px',
                      borderRadius: '4px',
                      background: active ? 'rgba(59, 130, 246, 0.2)' : 'transparent',
                      borderLeft: active ? '3px solid #3b82f6' : '3px solid transparent',
                      color: active ? '#ffffff' : '#9ca3af',
                      fontFamily: 'Consolas, monospace',
                      fontSize: '12px',
                      whiteSpace: 'pre-wrap'
                    }}
                  >
                    <span style={{ color: '#6b7280', minWidth: '18px', textAlign: 'right' }}>
                      {idx + 1}
                    </span>
                    <span>
                      <MathText text={line} />
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* POE Challenge */}
      {spec.poeChallenge && (
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '8px',
            padding: '10px 12px',
            background: 'rgba(245, 158, 11, 0.1)',
            border: '1px solid rgba(245, 158, 11, 0.35)',
            borderRadius: '8px',
            fontSize: '12.5px',
            color: '#fde68a'
          }}
        >
          <Lightbulb size={16} style={{ color: '#f59e0b', flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Thử thách Dự đoán – Quan sát:</strong> <MathText text={spec.poeChallenge} />
          </div>
        </div>
      )}
    </div>
  )
}

function ctrlBtnStyle(disabled: boolean): React.CSSProperties {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '5px 8px',
    borderRadius: '6px',
    border: '1px solid #3c3c3c',
    background: '#1e1e1e',
    color: disabled ? '#52525b' : '#e5e7eb',
    fontSize: '12px',
    fontWeight: 600,
    cursor: disabled ? 'default' : 'pointer'
  }
}
