import type { SourceRef } from '@shared/types'
import type { ChunkRow } from '../db/chunk-repo'

export function buildContextBlock(
  sources: { ref: string; fileName: string; label: string; content: string }[]
): string {
  return sources
    .map((s) => `[${s.ref}] (file: ${s.fileName}, ${s.label})\n${s.content}`)
    .join('\n\n---\n\n')
}

export function buildUserMessage(contextBlock: string, question: string): string {
  return `=== ĐOẠN TÀI LIỆU ===
${contextBlock}

=== CÂU HỎI ===
${question}`
}

export function toSourceRef(row: ChunkRow, ref: string): SourceRef {
  return {
    ref,
    chunkId: row.id,
    fileId: row.fileId,
    fileName: row.fileName,
    label: row.label,
    locator: row.locator,
    snippet: row.content.replace(/\s+/g, ' ').slice(0, 240)
  }
}
