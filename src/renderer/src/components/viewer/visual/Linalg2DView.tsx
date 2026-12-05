import React, { useState, useRef } from 'react'
import { Lightbulb, RotateCcw } from 'lucide-react'
import type { Linalg2DSpec } from '@shared/visual-spec'
import { MathText } from './MathText'

interface Linalg2DViewProps {
  spec: Linalg2DSpec
}

const W = 540
const H = 380
const CX = W / 2
const CY = H / 2
const SCALE = 52

const toPx = (x: number, y: number): [number, number] => [CX + x * SCALE, CY - y * SCALE]
const fromPx = (px: number, py: number): [number, number] => [
  Math.max(-4.5, Math.min(4.5, (px - CX) / SCALE)),
  Math.max(-3.2, Math.min(3.2, (CY - py) / SCALE))
]

function computeRealEigen(a: number, b: number, c: number, d: number): { val: number; vec: [number, number] }[] {
  const tr = a + d
  const det = a * d - b * c
  const disc = tr * tr - 4 * det
  if (disc < -1e-6) return []
  const sq = Math.sqrt(Math.max(0, disc))
  const lambdas = disc < 1e-6 ? [tr / 2] : [(tr + sq) / 2, (tr - sq) / 2]
  const out: { val: number; vec: [number, number] }[] = []
  for (const lam of lambdas) {
    let vx = 1
    let vy = 0
    if (Math.abs(b) > 1e-6) {
      vx = b
      vy = lam - a
    } else if (Math.abs(c) > 1e-6) {
      vx = lam - d
      vy = c
    } else if (Math.abs(lam - d) < 1e-6 && Math.abs(lam - a) > 1e-6) {
      vx = 0
      vy = 1
    }
    const len = Math.hypot(vx, vy)
    if (len > 1e-6) {
      out.push({ val: lam, vec: [vx / len, vy / len] })
    }
  }
  return out
}

export const Linalg2DView: React.FC<Linalg2DViewProps> = ({ spec }) => {
  const [mat, setMat] = useState<[[number, number], [number, number]]>(spec.matrix)
  const [vecV, setVecV] = useState<[number, number]>(spec.testVector ?? [1, 1])
  const [dragTarget, setDragTarget] = useState<'e1' | 'e2' | 'v' | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  const [[a, b], [c, d]] = mat
  const det = a * d - b * c
  const singular = Math.abs(det) < 0.05
  const av: [number, number] = [a * vecV[0] + b * vecV[1], c * vecV[0] + d * vecV[1]]
  const eigens = spec.showEigenvectors ? computeRealEigen(a, b, c, d) : []

  const defaultPresets: { label: string; matrix: [[number, number], [number, number]] }[] = [
    { label: 'Đơn vị I', matrix: [[1, 0], [0, 1]] },
    { label: 'Suy biến (det = 0)', matrix: [[2, 1], [1, 0.5]] },
    { label: 'Xoay 90°', matrix: [[0, -1], [1, 0]] },
    { label: 'Trượt (Shear)', matrix: [[1, 1], [0, 1]] },
    { label: 'Phản xạ (det < 0)', matrix: [[1, 0], [0, -1]] }
  ]
  const presets = spec.presets && spec.presets.length > 0 ? spec.presets : defaultPresets

  const handleMove = (e: React.PointerEvent<SVGSVGElement>): void => {
    if (!dragTarget || !svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width) * W
    const py = ((e.clientY - rect.top) / rect.height) * H
    const [wx, wy] = fromPx(px, py)
    const rx = Number(wx.toFixed(2))
    const ry = Number(wy.toFixed(2))
    if (dragTarget === 'e1') {
      setMat([[rx, b], [ry, d]])
    } else if (dragTarget === 'e2') {
      setMat([[a, rx], [c, ry]])
    } else {
      setVecV([rx, ry])
    }
  }

  // Unit circle transformed into ellipse
  const ellipsePath = (() => {
    if (!spec.showUnitCircle) return ''
    let path = ''
    for (let i = 0; i <= 64; i++) {
      const t = (i / 64) * Math.PI * 2
      const ux = Math.cos(t)
      const uy = Math.sin(t)
      const [px, py] = toPx(a * ux + b * uy, c * ux + d * uy)
      path += i === 0 ? `M ${px.toFixed(1)} ${py.toFixed(1)}` : ` L ${px.toFixed(1)} ${py.toFixed(1)}`
    }
    return path + ' Z'
  })()

  const [e1x, e1y] = toPx(a, c)
  const [e2x, e2y] = toPx(b, d)
  const [sumX, sumY] = toPx(a + b, c + d)
  const [vx, vy] = toPx(vecV[0], vecV[1])
  const [avx, avy] = toPx(av[0], av[1])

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
      <div>
        <h3 style={{ margin: 0, fontSize: '16px', color: '#f3f4f6' }}>{spec.title}</h3>
        {spec.subtitle && (
          <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#9ca3af' }}>
            <MathText text={spec.subtitle} />
          </p>
        )}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.55fr) minmax(220px, 1fr)',
          gap: '12px',
          alignItems: 'start'
        }}
      >
        {/* Play Area: Deforming Grid + Draggable Basis Vectors */}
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
            style={{ width: '100%', height: 'auto', display: 'block', touchAction: 'none' }}
            onPointerMove={handleMove}
            onPointerUp={() => setDragTarget(null)}
          >
            {/* Background static grid */}
            {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => {
              const [x1, y1] = toPx(k, -4)
              const [x2, y2] = toPx(k, 4)
              const [h1, v1] = toPx(-5, k)
              const [h2, v2] = toPx(5, k)
              return (
                <g key={`bg-${k}`} stroke="#1f2430" strokeWidth={1}>
                  <line x1={x1} y1={y1} x2={x2} y2={y2} />
                  <line x1={h1} y1={v1} x2={h2} y2={v2} />
                </g>
              )
            })}

            {/* Transformed grid lines */}
            {[-3, -2, -1, 0, 1, 2, 3].map((k) => {
              const [vx1, vy1] = toPx(a * k + b * -4, c * k + d * -4)
              const [vx2, vy2] = toPx(a * k + b * 4, c * k + d * 4)
              const [hx1, hy1] = toPx(a * -4 + b * k, c * -4 + d * k)
              const [hx2, hy2] = toPx(a * 4 + b * k, c * 4 + d * k)
              return (
                <g key={`tg-${k}`} stroke={k === 0 ? 'rgba(96,165,250,0.45)' : 'rgba(59,130,246,0.18)'} strokeWidth={k === 0 ? 1.4 : 1}>
                  <line x1={vx1} y1={vy1} x2={vx2} y2={vy2} />
                  <line x1={hx1} y1={hy1} x2={hx2} y2={hy2} />
                </g>
              )
            })}

            {/* Determinant parallelogram */}
            <polygon
              points={`${CX},${CY} ${e1x},${e1y} ${sumX},${sumY} ${e2x},${e2y}`}
              fill={singular ? 'rgba(239,68,68,0.22)' : det >= 0 ? 'rgba(16,185,129,0.2)' : 'rgba(245,158,11,0.22)'}
              stroke={singular ? '#ef4444' : det >= 0 ? '#10b981' : '#f59e0b'}
              strokeWidth={1.2}
            />

            {/* Unit circle -> transformed ellipse */}
            {spec.showUnitCircle && (
              <>
                <circle cx={CX} cy={CY} r={SCALE} fill="none" stroke="#3f3f46" strokeDasharray="4 4" />
                <path d={ellipsePath} fill="none" stroke="rgba(167, 139, 250, 0.7)" strokeWidth={1.8} />
              </>
            )}

            {/* Eigenvector directions */}
            {eigens.map((eg, idx) => {
              const [p1x, p1y] = toPx(eg.vec[0] * 4, eg.vec[1] * 4)
              const [p2x, p2y] = toPx(-eg.vec[0] * 4, -eg.vec[1] * 4)
              return (
                <line
                  key={`eg-${idx}`}
                  x1={p1x}
                  y1={p1y}
                  x2={p2x}
                  y2={p2y}
                  stroke="#f472b6"
                  strokeWidth={1.2}
                  strokeDasharray="5 5"
                  opacity={0.7}
                />
              )
            })}

            {/* Input v & Output Av */}
            <line x1={CX} y1={CY} x2={vx} y2={vy} stroke="#f59e0b" strokeWidth={2} strokeDasharray="4 3" />
            <line x1={CX} y1={CY} x2={avx} y2={avy} stroke="#a78bfa" strokeWidth={2.4} />
            <circle
              cx={vx}
              cy={vy}
              r={6}
              fill="#f59e0b"
              stroke="#fff"
              strokeWidth={1.5}
              style={{ cursor: 'grab' }}
              onPointerDown={(e) => {
                e.stopPropagation()
                setDragTarget('v')
                svgRef.current?.setPointerCapture(e.pointerId)
              }}
            />
            <text x={vx + 9} y={vy - 6} fill="#fbbf24" fontSize={11} fontWeight={700}>v</text>
            <circle cx={avx} cy={avy} r={4.5} fill="#a78bfa" />
            <text x={avx + 9} y={avy - 6} fill="#c4b5fd" fontSize={11} fontWeight={700}>Av</text>

            {/* Draggable e1' (column 1 - blue) */}
            <line x1={CX} y1={CY} x2={e1x} y2={e1y} stroke="#3b82f6" strokeWidth={3} />
            <circle
              cx={e1x}
              cy={e1y}
              r={7.5}
              fill="#3b82f6"
              stroke="#ffffff"
              strokeWidth={2}
              style={{ cursor: 'grab' }}
              onPointerDown={(e) => {
                e.stopPropagation()
                setDragTarget('e1')
                svgRef.current?.setPointerCapture(e.pointerId)
              }}
            />
            <text x={e1x + 10} y={e1y + 4} fill="#60a5fa" fontSize={12} fontWeight={700}>e₁&apos;</text>

            {/* Draggable e2' (column 2 - emerald) */}
            <line x1={CX} y1={CY} x2={e2x} y2={e2y} stroke="#10b981" strokeWidth={3} />
            <circle
              cx={e2x}
              cy={e2y}
              r={7.5}
              fill="#10b981"
              stroke="#ffffff"
              strokeWidth={2}
              style={{ cursor: 'grab' }}
              onPointerDown={(e) => {
                e.stopPropagation()
                setDragTarget('e2')
                svgRef.current?.setPointerCapture(e.pointerId)
              }}
            />
            <text x={e2x + 10} y={e2y + 4} fill="#34d399" fontSize={12} fontWeight={700}>e₂&apos;</text>
          </svg>
          <div style={{ fontSize: '11px', color: '#9ca3af', paddingTop: '4px' }}>
            Kéo trực tiếp đầu mút <strong style={{ color: '#60a5fa' }}>e₁&apos;</strong>,{' '}
            <strong style={{ color: '#34d399' }}>e₂&apos;</strong> hoặc{' '}
            <strong style={{ color: '#fbbf24' }}>v</strong> trên mặt phẳng.
          </div>
        </div>

        {/* Right Panel: Color-coded Matrix + Invariants + Presets */}
        <div
          style={{
            background: '#252526',
            border: '1px solid #3c3c3c',
            borderRadius: '8px',
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px'
          }}
        >
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#d1d5db' }}>
            Ma trận biến đổi A = [<span style={{ color: '#60a5fa' }}>e₁&apos;</span>{' '}
            <span style={{ color: '#34d399' }}>e₂&apos;</span>]
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '6px',
              padding: '8px',
              borderLeft: '2px solid #6b7280',
              borderRight: '2px solid #6b7280',
              borderRadius: '6px',
              background: '#1a1b1e',
              fontFamily: 'Consolas, monospace',
              textAlign: 'center',
              fontSize: '14px',
              fontWeight: 700
            }}
          >
            <span style={{ color: '#60a5fa' }}>{a.toFixed(2)}</span>
            <span style={{ color: '#34d399' }}>{b.toFixed(2)}</span>
            <span style={{ color: '#60a5fa' }}>{c.toFixed(2)}</span>
            <span style={{ color: '#34d399' }}>{d.toFixed(2)}</span>
          </div>

          <div
            style={{
              padding: '8px 10px',
              borderRadius: '6px',
              background: singular ? 'rgba(239,68,68,0.16)' : 'rgba(16,185,129,0.12)',
              border: singular ? '1px solid #ef4444' : '1px solid rgba(16,185,129,0.35)',
              fontSize: '12px'
            }}
          >
            <div>
              <strong>det(A) = {det.toFixed(2)}</strong>
            </div>
            <div style={{ fontSize: '11.5px', color: singular ? '#fca5a5' : '#a7f3d0', marginTop: '2px' }}>
              {singular
                ? 'Ma trận suy biến (không khả nghịch): không gian bị nén phẳng!'
                : det > 0
                  ? `Diện tích phóng đại ${Math.abs(det).toFixed(2)}×, giữ nguyên hướng.`
                  : `Diện tích ${Math.abs(det).toFixed(2)}×, bị lật ngược hướng (det < 0).`}
            </div>
          </div>

          <div style={{ fontSize: '11.5px', color: '#9ca3af', fontFamily: 'Consolas, monospace' }}>
            v = [{vecV[0].toFixed(1)}, {vecV[1].toFixed(1)}] → Av = [{av[0].toFixed(2)}, {av[1].toFixed(2)}]
          </div>

          {spec.showEigenvectors && (
            <div style={{ fontSize: '11.5px', color: '#f9a8d4' }}>
              Trị riêng thực:{' '}
              {eigens.length > 0
                ? eigens.map((e, i) => `λ${i + 1}=${e.val.toFixed(2)}`).join(', ')
                : 'Không có trị riêng thực (phép quay)'}
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
            {presets.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setMat(p.matrix)}
                style={{
                  padding: '4px 8px',
                  borderRadius: '5px',
                  border: '1px solid #3c3c3c',
                  background: '#1e1e1e',
                  color: '#e5e7eb',
                  fontSize: '11px',
                  cursor: 'pointer'
                }}
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMat(spec.matrix)
                setVecV(spec.testVector ?? [1, 1])
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 8px',
                borderRadius: '5px',
                border: '1px solid #3c3c3c',
                background: '#1e1e1e',
                color: '#e5e7eb',
                fontSize: '11px',
                cursor: 'pointer'
              }}
            >
              <RotateCcw size={11} /> Đặt lại
            </button>
          </div>
        </div>
      </div>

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
