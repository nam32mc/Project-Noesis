import type { Rect } from '@shared/types'

export function clamp01(n: number): number {
  return Math.min(Math.max(n, 0), 1)
}

export function unionRects(rs: Rect[]): Rect {
  if (rs.length === 0) {
    return { x: 0, y: 0, w: 0, h: 0 }
  }

  const x0 = Math.min(...rs.map((r) => r.x))
  const y0 = Math.min(...rs.map((r) => r.y))
  const x1 = Math.max(...rs.map((r) => r.x + r.w))
  const y1 = Math.max(...rs.map((r) => r.y + r.h))

  return {
    x: clamp01(x0),
    y: clamp01(y0),
    w: clamp01(x1 - x0),
    h: clamp01(y1 - y0)
  }
}
