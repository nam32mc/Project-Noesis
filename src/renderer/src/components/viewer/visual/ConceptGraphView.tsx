import React, { useMemo, useState } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MarkerType,
  type Node,
  type Edge
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import katex from 'katex'
import { Lightbulb } from 'lucide-react'
import type { ConceptGraphSpec } from '@shared/visual-spec'
import { MathText } from './MathText'

interface ConceptGraphViewProps {
  spec: ConceptGraphSpec
}

const CAT_COLORS: Record<string, { border: string; bg: string; badge: string }> = {
  core: { border: '#3b82f6', bg: '#172554', badge: 'Khái niệm cốt lõi' },
  theorem: { border: '#f59e0b', bg: '#451a03', badge: 'Định lý / Tính chất' },
  method: { border: '#10b981', bg: '#064e3b', badge: 'Phương pháp / Thuật toán' },
  warning: { border: '#ef4444', bg: '#450a0a', badge: 'Điều kiện / Lưu ý' }
}

export const ConceptGraphView: React.FC<ConceptGraphViewProps> = ({ spec }) => {
  const [selectedId, setSelectedId] = useState<string>(spec.nodes[0]?.id ?? '')

  const { flowNodes, flowEdges } = useMemo(() => {
    // Tính tầng (topological depth) đơn giản từ edges
    const inDeg = new Map<string, number>()
    const adj = new Map<string, string[]>()
    for (const n of spec.nodes) {
      inDeg.set(n.id, 0)
      adj.set(n.id, [])
    }
    for (const e of spec.edges) {
      if (adj.has(e.from) && inDeg.has(e.to)) {
        adj.get(e.from)!.push(e.to)
        inDeg.set(e.to, (inDeg.get(e.to) ?? 0) + 1)
      }
    }

    const level = new Map<string, number>()
    const queue: string[] = []
    for (const n of spec.nodes) {
      if ((inDeg.get(n.id) ?? 0) === 0) {
        level.set(n.id, 0)
        queue.push(n.id)
      }
    }
    while (queue.length > 0) {
      const cur = queue.shift()!
      const curLvl = level.get(cur) ?? 0
      for (const nxt of adj.get(cur) ?? []) {
        if (!level.has(nxt) || (level.get(nxt) ?? 0) < curLvl + 1) {
          level.set(nxt, Math.min(curLvl + 1, 5))
          queue.push(nxt)
        }
      }
    }

    const buckets = new Map<number, typeof spec.nodes>()
    spec.nodes.forEach((n, idx) => {
      const lvl = level.get(n.id) ?? Math.floor(idx / 3)
      const list = buckets.get(lvl) ?? []
      list.push(n)
      buckets.set(lvl, list)
    })

    const fNodes: Node[] = []
    for (const [lvl, items] of buckets.entries()) {
      const totalWidth = items.length * 230
      items.forEach((n, idx) => {
        const theme = CAT_COLORS[n.category ?? 'core'] ?? CAT_COLORS.core
        const isSel = n.id === selectedId
        fNodes.push({
          id: n.id,
          position: { x: idx * 230 - totalWidth / 2 + 320, y: lvl * 130 + 24 },
          data: { label: n.label },
          style: {
            background: theme.bg,
            color: '#f3f4f6',
            border: `${isSel ? 2.5 : 1.5}px solid ${isSel ? '#ffffff' : theme.border}`,
            borderRadius: '10px',
            padding: '10px 14px',
            fontSize: '12.5px',
            fontWeight: 600,
            width: 196,
            textAlign: 'center',
            boxShadow: isSel ? '0 0 0 3px rgba(59,130,246,0.35)' : '0 2px 8px rgba(0,0,0,0.35)'
          }
        })
      })
    }

    const validIds = new Set(spec.nodes.map((n) => n.id))
    const fEdges: Edge[] = spec.edges
      .filter((e) => validIds.has(e.from) && validIds.has(e.to))
      .map((e, i) => ({
        id: `e-${i}-${e.from}-${e.to}`,
        source: e.from,
        target: e.to,
        label: e.label,
        animated: false,
        markerEnd: { type: MarkerType.ArrowClosed, color: '#9ca3af' },
        style: { stroke: '#6b7280', strokeWidth: 1.6 },
        labelStyle: { fill: '#d1d5db', fontSize: 11 },
        labelBgStyle: { fill: '#1e1e1e', fillOpacity: 0.9 }
      }))

    return { flowNodes: fNodes, flowEdges: fEdges }
  }, [spec, selectedId])

  const activeNode = spec.nodes.find((n) => n.id === selectedId) ?? spec.nodes[0]
  const renderedFormula = useMemo(() => {
    if (!activeNode?.formula) return ''
    try {
      return katex.renderToString(activeNode.formula.replace(/^\$+|\$+$/g, ''), {
        displayMode: false,
        throwOnError: false
      })
    } catch {
      return activeNode.formula
    }
  }, [activeNode])

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: '#1e1e1e',
        color: '#e5e7eb',
        padding: '14px',
        gap: '10px'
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
          flex: 1,
          minHeight: '240px',
          background: '#14171f',
          border: '1px solid #3c3c3c',
          borderRadius: '8px',
          overflow: 'hidden'
        }}
      >
        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          fitView
          onNodeClick={(_e, node) => setSelectedId(node.id)}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="#2a2f3a" gap={20} />
          <Controls />
        </ReactFlow>
      </div>

      {/* Selected Node Inspector */}
      {activeNode && (
        <div
          style={{
            background: '#252526',
            border: '1px solid #3c3c3c',
            borderRadius: '8px',
            padding: '12px 14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <strong style={{ fontSize: '14px', color: '#f3f4f6' }}>{activeNode.label}</strong>
            <span
              style={{
                fontSize: '10.5px',
                padding: '2px 7px',
                borderRadius: '999px',
                border: `1px solid ${(CAT_COLORS[activeNode.category ?? 'core'] ?? CAT_COLORS.core).border}`,
                color: '#e5e7eb'
              }}
            >
              {(CAT_COLORS[activeNode.category ?? 'core'] ?? CAT_COLORS.core).badge}
            </span>
          </div>
          <div style={{ fontSize: '12.5px', color: '#d1d5db', lineHeight: 1.55 }}>
            <MathText text={activeNode.detail} />
          </div>
          {renderedFormula && (
            <div
              style={{
                padding: '6px 10px',
                background: '#1a1b1e',
                borderRadius: '6px',
                border: '1px solid #3c3c3c',
                overflowX: 'auto'
              }}
              dangerouslySetInnerHTML={{ __html: renderedFormula }}
            />
          )}
        </div>
      )}

      {spec.poeChallenge && (
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '8px',
            padding: '8px 12px',
            background: 'rgba(245, 158, 11, 0.1)',
            border: '1px solid rgba(245, 158, 11, 0.35)',
            borderRadius: '8px',
            fontSize: '12px',
            color: '#fde68a'
          }}
        >
          <Lightbulb size={15} style={{ color: '#f59e0b', flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Gợi ý khám phá:</strong> <MathText text={spec.poeChallenge} />
          </div>
        </div>
      )}
    </div>
  )
}
