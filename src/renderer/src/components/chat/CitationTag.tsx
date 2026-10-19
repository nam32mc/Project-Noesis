import React from 'react'
import type { SourceRef } from '@shared/types'
import { useWorkspaceStore } from '../../stores/workspaceStore'

interface CitationTagProps {
  refId: string
  sources?: SourceRef[]
}

export const CitationTag: React.FC<CitationTagProps> = ({ refId, sources }) => {
  const jumpToSource = useWorkspaceStore((s) => s.jumpToSource)
  const source = sources?.find((s) => s.ref === refId)

  if (!source) {
    return (
      <span
        style={{
          opacity: 0.5,
          fontSize: '11px',
          padding: '1px 4px',
          background: 'var(--bg-active)',
          borderRadius: '3px',
          margin: '0 2px'
        }}
        title={`Nguồn [${refId}] không có trong danh sách trích dẫn`}
      >
        [{refId}]
      </span>
    )
  }

  const numLabel = refId.replace(/^C/, '')
  const tooltipText = `${source.fileName} · ${source.label}\n\n"${source.snippet}"`

  return (
    <button
      type="button"
      className="citation-tag"
      title={tooltipText}
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        jumpToSource(source)
      }}
    >
      [{numLabel}]
    </button>
  )
}
