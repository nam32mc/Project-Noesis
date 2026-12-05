import React, { useMemo } from 'react'
import katex from 'katex'
import { parseMathText } from './math-text'

interface MathTextProps {
  text: string
  className?: string
  style?: React.CSSProperties
}

export const MathText: React.FC<MathTextProps> = ({ text, className, style }) => {
  const parts = useMemo(() => {
    const segments = parseMathText(text)
    return segments.map((seg, idx) => {
      if (seg.type === 'text') {
        return { key: idx, isHtml: false as const, value: seg.content }
      }
      try {
        const html = katex.renderToString(seg.content, {
          displayMode: seg.type === 'display',
          throwOnError: false,
          strict: false
        })
        return { key: idx, isHtml: true as const, value: html }
      } catch {
        return { key: idx, isHtml: false as const, value: seg.content }
      }
    })
  }, [text])

  return (
    <span className={className} style={style}>
      {parts.map((p) =>
        p.isHtml ? (
          <span key={p.key} dangerouslySetInnerHTML={{ __html: p.value }} />
        ) : (
          <React.Fragment key={p.key}>{p.value}</React.Fragment>
        )
      )}
    </span>
  )
}
