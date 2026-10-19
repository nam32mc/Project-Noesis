import type { ReactElement } from 'react'
import type { Rect } from '@shared/types'

export function BBoxOverlay({ rects, nonce }: { rects: Rect[]; nonce: number }): ReactElement {
  const pad = 0.003
  return (
    <>
      {rects.map((r, i) => (
        <div
          key={`${nonce}-${i}`}
          className="bbox"
          style={{
            left: `${Math.max(0, (r.x - pad) * 100)}%`,
            top: `${Math.max(0, (r.y - pad) * 100)}%`,
            width: `${Math.min(100, (r.w + 2 * pad) * 100)}%`,
            height: `${Math.min(100, (r.h + 2 * pad) * 100)}%`
          }}
        />
      ))}
    </>
  )
}
