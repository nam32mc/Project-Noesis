import React, { useState, useMemo, useRef } from 'react'
import { compile, type EvalFunction } from 'mathjs'
import { Lightbulb, RotateCcw } from 'lucide-react'
import type { Calculus2DSpec } from '@shared/visual-spec'
import { MathText } from './MathText'

interface Calculus2DViewProps {
  spec: Calculus2DSpec
}

const W = 720
const H = 360
const PAD = 42

function safeEval(fn: EvalFunction | null, x: number): number | null {
  if (!fn) return null
  try {
    const val = fn.evaluate({ x })
    return typeof val === 'number' && Number.isFinite(val) ? val : null
  } catch {
    return null
  }
}

export const Calculus2DView: React.FC<Calculus2DViewProps> = ({ spec }) => {
  const [exprText, setExprText] = useState(spec.expr)
  const [feature, setFeature] = useState<'tangent' | 'secant' | 'riemann' | 'plot'>(spec.feature)
  const [x0, setX0] = useState(spec.x0)
  const [dx, setDx] = useState(spec.dx ?? 1.2)
  const [riemannN, setRiemannN] = useState(spec.riemannN ?? 8)
  const [dragging, setDragging] = useState(false)
  const svgRef = useRef<SVGSVGElement>(null)

  const [xMin, xMax] = spec.xRange[0] < spec.xRange[1] ? spec.xRange : [-5, 5]

  const { compiled, parseError } = useMemo(() => {
    try {
      return { compiled: compile(exprText), parseError: null as string | null }
    } catch (err) {
      return {
        compiled: null,
        parseError: err instanceof Error ? err.message : 'Biểu thức không hợp lệ'
      }
    }
  }, [exprText])

  const compareCompiled = useMemo(() => {
    if (!spec.compareExpr) return null
    try {
      return compile(spec.compareExpr)
    } catch {
      return null
    }
  }, [spec.compareExpr])

  const { samples, compareSamples, yMin, yMax } = useMemo(() => {
    const pts: { x: number; y: number | null }[] = []
    const cPts: { x: number; y: number | null }[] = []
    const steps = 240
    let minY = Infinity
    let maxY = -Infinity

    for (let i = 0; i <= steps; i++) {
      const x = xMin + ((xMax - xMin) * i) / steps
      const y = safeEval(compiled, x)
      pts.push({ x, y })
      if (y !== null && Math.abs(y) < 1e4) {
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
      if (compareCompiled) {
        const cy = safeEval(compareCompiled, x)
        cPts.push({ x, y: cy })
        if (cy !== null && Math.abs(cy) < 1e4) {
          if (cy < minY) minY = cy
          if (cy > maxY) maxY = cy
        }
      }
    }

    if (spec.yRange && spec.yRange[0] < spec.yRange[1]) {
      return { samples: pts, compareSamples: cPts, yMin: spec.yRange[0], yMax: spec.yRange[1] }
    }
    if (!Number.isFinite(minY) || !Number.isFinite(maxY)) {
      return { samples: pts, compareSamples: cPts, yMin: -5, yMax: 5 }
    }
    const span = Math.max(2, maxY - minY)
    return {
      samples: pts,
      compareSamples: cPts,
      yMin: Math.min(minY - span * 0.15, -0.5),
      yMax: Math.max(maxY + span * 0.15, 0.5)
    }
  }, [compiled, compareCompiled, xMin, xMax, spec.yRange])

  const toPxX = (x: number): number => PAD + ((x - xMin) / (xMax - xMin)) * (W - PAD * 2)
  const toPxY = (y: number): number => H - PAD - ((y - yMin) / (yMax - yMin)) * (H - PAD * 2)
  const fromPxX = (px: number): number =>
    xMin + ((px - PAD) / (W - PAD * 2)) * (xMax - xMin)

  const buildPath = (pts: { x: number; y: number | null }[]): string => {
    let d = ''
    let penDown = false
    for (const p of pts) {
      if (p.y === null || p.y < yMin - (yMax - yMin) * 2 || p.y > yMax + (yMax - yMin) * 2) {
        penDown = false
        continue
      }
      const px = toPxX(p.x).toFixed(1)
      const py = toPxY(p.y).toFixed(1)
      d += penDown ? ` L ${px} ${py}` : ` M ${px} ${py}`
      penDown = true
    }
    return d
  }

  const y0 = safeEval(compiled, x0)
  const eps = 1e-4
  const yPlus = safeEval(compiled, x0 + eps)
  const yMinus = safeEval(compiled, x0 - eps)
  const slope = yPlus !== null && yMinus !== null ? (yPlus - yMinus) / (2 * eps) : null

  const x1 = Math.min(xMax, Math.max(xMin, x0 + dx))
  const y1 = safeEval(compiled, x1)
  const secantSlope =
    y0 !== null && y1 !== null && Math.abs(x1 - x0) > 1e-6 ? (y1 - y0) / (x1 - x0) : null

  // Riemann rectangles on [xMin * 0.6, xMax * 0.6] or [0, x0] -> use [a, b] = [Math.min(0, x0), Math.max(0, x0)] if |x0|>0.2 else [xMin/2, xMax/2]
  const rA = Math.abs(x0) > 0.25 ? Math.min(0, x0) : xMin * 0.5
  const rB = Math.abs(x0) > 0.25 ? Math.max(0, x0) : xMax * 0.5
  const riemannRects = useMemo(() => {
    if (feature !== 'riemann' || !compiled || rB <= rA) return { rects: [], approxArea: 0 }
    const rects: { x: number; w: number; h: number; y: number; positive: boolean }[] = []
    const step = (rB - rA) / riemannN
    let sum = 0
    for (let i = 0; i < riemannN; i++) {
      const mid = rA + (i + 0.5) * step
      const val = safeEval(compiled, mid)
      if (val === null) continue
      sum += val * step
      const pxL = toPxX(rA + i * step)
      const pxR = toPxX(rA + (i + 1) * step)
      const py0 = toPxY(0)
      const pyV = toPxY(val)
      rects.push({
        x: pxL,
        w: Math.max(1, pxR - pxL - 1),
        y: Math.min(py0, pyV),
        h: Math.abs(pyV - py0),
        positive: val >= 0
      })
    }
    return { rects, approxArea: sum }
  }, [feature, compiled, rA, rB, riemannN, xMin, xMax, yMin, yMax])

  const handlePointer = (e: React.PointerEvent<SVGSVGElement>): void => {
    const svg = svgRef.current
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width) * W
    const nextX = Math.min(xMax, Math.max(xMin, fromPxX(px)))
    setX0(Number(nextX.toFixed(2)))
  }

  const axisX = toPxY(0)
  const axisY = toPxX(0)

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'auto',
        padding: '16px',
        gap: '12px',
        background: '#1e1e1e',
        color: '#e5e7eb',
        fontSize: '13px'
      }}
    >
      {/* Header + Mode Switcher */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px'
        }}
      >
        <div>
          <h3 style={{ margin: 0, fontSize: '16px', color: '#f3f4f6' }}>{spec.title}</h3>
          {spec.subtitle && (
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#9ca3af' }}>
              <MathText text={spec.subtitle} />
            </p>
          )}
        </div>
        <div style={{ display: 'inline-flex', gap: '4px', flexWrap: 'wrap' }}>
          {(
            [
              ['tangent', 'Tiếp tuyến'],
              ['secant', 'Cát tuyến Δx'],
              ['riemann', 'Tích phân Riemann'],
              ['plot', 'Đồ thị']
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFeature(id)}
              style={{
                padding: '4px 10px',
                borderRadius: '6px',
                border: '1px solid #3c3c3c',
                background: feature === id ? '#2563eb' : '#252526',
                color: feature === id ? '#ffffff' : '#d1d5db',
                fontSize: '11.5px',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Play Area (SVG with Direct Drag) */}
      <div
        style={{
          background: '#14171f',
          border: '1px solid #3c3c3c',
          borderRadius: '8px',
          padding: '8px'
        }}
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          style={{ width: '100%', height: 'auto', display: 'block', cursor: dragging ? 'grabbing' : 'crosshair', touchAction: 'none' }}
          onPointerDown={(e) => {
            setDragging(true)
            e.currentTarget.setPointerCapture(e.pointerId)
            handlePointer(e)
          }}
          onPointerMove={(e) => {
            if (dragging) handlePointer(e)
          }}
          onPointerUp={() => setDragging(false)}
        >
          {/* Grid */}
          {Array.from({ length: 11 }, (_, i) => {
            const gx = xMin + ((xMax - xMin) * i) / 10
            const px = toPxX(gx)
            return (
              <g key={`gx-${i}`}>
                <line x1={px} y1={PAD} x2={px} y2={H - PAD} stroke="#232834" strokeWidth={1} />
                <text x={px} y={H - 16} fill="#6b7280" fontSize={10} textAnchor="middle">
                  {gx.toFixed(1).replace(/\.0$/, '')}
                </text>
              </g>
            )
          })}
          {Array.from({ length: 7 }, (_, i) => {
            const gy = yMin + ((yMax - yMin) * i) / 6
            const py = toPxY(gy)
            return (
              <g key={`gy-${i}`}>
                <line x1={PAD} y1={py} x2={W - PAD} y2={py} stroke="#232834" strokeWidth={1} />
                <text x={PAD - 8} y={py + 3} fill="#6b7280" fontSize={10} textAnchor="end">
                  {gy.toFixed(1).replace(/\.0$/, '')}
                </text>
              </g>
            )
          })}

          {/* Axes */}
          {axisX >= PAD && axisX <= H - PAD && (
            <line x1={PAD} y1={axisX} x2={W - PAD} y2={axisX} stroke="#52525b" strokeWidth={1.5} />
          )}
          {axisY >= PAD && axisY <= W - PAD && (
            <line x1={axisY} y1={PAD} x2={axisY} y2={H - PAD} stroke="#52525b" strokeWidth={1.5} />
          )}

          {/* Riemann Rectangles */}
          {feature === 'riemann' &&
            riemannRects.rects.map((r, i) => (
              <rect
                key={i}
                x={r.x}
                y={r.y}
                width={r.w}
                height={r.h}
                fill={r.positive ? 'rgba(16, 185, 129, 0.28)' : 'rgba(239, 68, 68, 0.28)'}
                stroke={r.positive ? '#10b981' : '#ef4444'}
                strokeWidth={1}
              />
            ))}

          {/* Compare Curve */}
          {compareSamples.length > 0 && (
            <path
              d={buildPath(compareSamples)}
              fill="none"
              stroke="#10b981"
              strokeWidth={2}
              strokeDasharray="6 4"
            />
          )}

          {/* Main Curve f(x) */}
          <path d={buildPath(samples)} fill="none" stroke="#3b82f6" strokeWidth={2.5} />

          {/* Tangent line */}
          {feature === 'tangent' && y0 !== null && slope !== null && (
            <line
              x1={toPxX(xMin)}
              y1={toPxY(y0 + slope * (xMin - x0))}
              x2={toPxX(xMax)}
              y2={toPxY(y0 + slope * (xMax - x0))}
              stroke="#f59e0b"
              strokeWidth={2}
            />
          )}

          {/* Secant line */}
          {feature === 'secant' && y0 !== null && y1 !== null && secantSlope !== null && (
            <>
              <line
                x1={toPxX(xMin)}
                y1={toPxY(y0 + secantSlope * (xMin - x0))}
                x2={toPxX(xMax)}
                y2={toPxY(y0 + secantSlope * (xMax - x0))}
                stroke="#f59e0b"
                strokeWidth={2}
              />
              <circle cx={toPxX(x1)} cy={toPxY(y1)} r={5.5} fill="#10b981" stroke="#fff" strokeWidth={1.5} />
            </>
          )}

          {/* Draggable point (x0, f(x0)) */}
          {y0 !== null && (
            <g>
              <line
                x1={toPxX(x0)}
                y1={toPxY(y0)}
                x2={toPxX(x0)}
                y2={Math.min(H - PAD, Math.max(PAD, axisX))}
                stroke="rgba(59, 130, 246, 0.45)"
                strokeDasharray="3 3"
              />
              <circle cx={toPxX(x0)} cy={toPxY(y0)} r={7} fill="#3b82f6" stroke="#ffffff" strokeWidth={2} />
            </g>
          )}
        </svg>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', padding: '6px 4px 2px', fontSize: '11.5px', color: '#9ca3af' }}>
          <span><strong style={{ color: '#60a5fa' }}>━</strong> f(x) = {exprText}</span>
          {feature === 'tangent' && <span><strong style={{ color: '#f59e0b' }}>━</strong> Tiếp tuyến tại x₀</span>}
          {feature === 'secant' && <span><strong style={{ color: '#f59e0b' }}>━</strong> Cát tuyến qua x₀ và x₀+Δx</span>}
          {spec.compareExpr && <span><strong style={{ color: '#10b981' }}>┅</strong> {spec.compareLabel || spec.compareExpr}</span>}
          <span style={{ marginLeft: 'auto', color: '#60a5fa' }}>Kéo trực tiếp trên đồ thị để đổi x₀</span>
        </div>
      </div>

      {/* Controls & Live Readouts */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '10px',
          background: '#252526',
          border: '1px solid #3c3c3c',
          borderRadius: '8px',
          padding: '12px'
        }}
      >
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px' }}>
          <span style={{ color: '#9ca3af' }}>Biểu thức f(x) (AST an toàn qua Math.js):</span>
          <input
            type="text"
            value={exprText}
            onChange={(e) => setExprText(e.target.value)}
            style={{
              background: '#1a1b1e',
              border: parseError ? '1px solid #ef4444' : '1px solid #3c3c3c',
              borderRadius: '6px',
              padding: '5px 8px',
              color: '#f3f4f6',
              fontFamily: 'Consolas, monospace',
              fontSize: '12.5px'
            }}
          />
          {parseError && <span style={{ color: '#fca5a5', fontSize: '11px' }}>{parseError}</span>}
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px' }}>
          <span style={{ color: '#9ca3af' }}>
            Điểm <strong style={{ color: '#60a5fa' }}>x₀ = {x0.toFixed(2)}</strong>
          </span>
          <input
            type="range"
            min={xMin}
            max={xMax}
            step={0.05}
            value={x0}
            onChange={(e) => setX0(Number(e.target.value))}
            style={{ accentColor: '#3b82f6' }}
          />
        </label>

        {feature === 'secant' && (
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px' }}>
            <span style={{ color: '#9ca3af' }}>
              Bước <strong style={{ color: '#10b981' }}>Δx = {dx.toFixed(2)}</strong>
            </span>
            <input
              type="range"
              min={0.05}
              max={(xMax - xMin) / 2}
              step={0.05}
              value={dx}
              onChange={(e) => setDx(Number(e.target.value))}
              style={{ accentColor: '#10b981' }}
            />
          </label>
        )}

        {feature === 'riemann' && (
          <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12px' }}>
            <span style={{ color: '#9ca3af' }}>
              Số hình chữ nhật <strong style={{ color: '#10b981' }}>N = {riemannN}</strong>
            </span>
            <input
              type="range"
              min={2}
              max={50}
              step={1}
              value={riemannN}
              onChange={(e) => setRiemannN(Number(e.target.value))}
              style={{ accentColor: '#10b981' }}
            />
          </label>
        )}
      </div>

      {/* Live Numeric Readout Strip */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        <div style={metricPillStyle}>
          f({x0.toFixed(2)}) = <strong style={{ color: '#60a5fa' }}>{y0 !== null ? y0.toFixed(3) : 'NaN'}</strong>
        </div>
        {slope !== null && (
          <div style={metricPillStyle}>
            Đạo hàm f&apos;({x0.toFixed(2)}) ≈ <strong style={{ color: '#f59e0b' }}>{slope.toFixed(3)}</strong>
          </div>
        )}
        {feature === 'secant' && secantSlope !== null && (
          <div style={metricPillStyle}>
            Hệ số góc cát tuyến = <strong style={{ color: '#10b981' }}>{secantSlope.toFixed(3)}</strong>
          </div>
        )}
        {feature === 'riemann' && (
          <div style={metricPillStyle}>
            Tổng Riemann [{rA.toFixed(1)}, {rB.toFixed(1)}] ≈{' '}
            <strong style={{ color: '#10b981' }}>{riemannRects.approxArea.toFixed(3)}</strong>
          </div>
        )}
      </div>

      {/* Presets / Counterfactuals */}
      {spec.presets && spec.presets.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
          <span style={{ fontSize: '11.5px', color: '#9ca3af' }}>Thử nhanh:</span>
          {spec.presets.map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                if (p.expr) setExprText(p.expr)
                if (p.x0 !== undefined) setX0(p.x0)
                if (p.dx !== undefined) setDx(p.dx)
                if (p.riemannN !== undefined) setRiemannN(p.riemannN)
                if (p.feature) setFeature(p.feature)
              }}
              style={presetBtnStyle}
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setExprText(spec.expr)
              setFeature(spec.feature)
              setX0(spec.x0)
              setDx(spec.dx ?? 1.2)
              setRiemannN(spec.riemannN ?? 8)
            }}
            style={presetBtnStyle}
          >
            <RotateCcw size={12} /> Đặt lại
          </button>
        </div>
      )}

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

const metricPillStyle: React.CSSProperties = {
  padding: '6px 10px',
  background: '#252526',
  border: '1px solid #3c3c3c',
  borderRadius: '6px',
  fontSize: '12px',
  fontFamily: 'Consolas, monospace'
}

const presetBtnStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: '4px',
  padding: '4px 9px',
  borderRadius: '6px',
  border: '1px solid #3c3c3c',
  background: '#252526',
  color: '#e5e7eb',
  fontSize: '11.5px',
  cursor: 'pointer'
}
