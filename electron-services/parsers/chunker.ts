import { randomUUID } from 'crypto'

export interface RawPageText {
  pageNum: number
  text: string
  lines?: Array<{
    text: string
    bbox: { x: number; y: number; w: number; h: number }
  }>
}

export interface DocumentChunk {
  id: string
  content: string
  pageNum: number
  bboxJson?: string
}

export function chunkDocument(
  pages: RawPageText[],
  chunkSizeTokens = 500,
  overlapTokens = 50
): DocumentChunk[] {
  const charsPerToken = 4
  const chunkSizeBytes = chunkSizeTokens * charsPerToken
  const overlapBytes = overlapTokens * charsPerToken

  const chunks: DocumentChunk[] = []

  for (const page of pages) {
    let currentIdx = 0
    const textLen = page.text.length

    if (textLen === 0) continue

    while (currentIdx < textLen) {
      let endIdx = currentIdx + chunkSizeBytes
      
      // Try to find a natural break (newline or period) within a reasonable window
      if (endIdx < textLen) {
        const breakWindow = page.text.substring(endIdx - 100, endIdx + 100)
        const breakIdx = Math.max(breakWindow.lastIndexOf('\n'), breakWindow.lastIndexOf('. '))
        if (breakIdx !== -1) {
          endIdx = (endIdx - 100) + breakIdx + 1
        }
      } else {
        endIdx = textLen
      }

      const chunkContent = page.text.substring(currentIdx, endIdx).trim()
      
      if (chunkContent.length > 50) { // Ignore very small chunks
        // Calculate bbox based on lines that overlap with this chunk
        let bboxJson: string | undefined = undefined
        if (page.lines && page.lines.length > 0) {
          const relevantLines = page.lines.filter(l => 
            chunkContent.includes(l.text.trim()) || l.text.includes(chunkContent.substring(0, 50))
          )
          if (relevantLines.length > 0) {
            bboxJson = JSON.stringify(relevantLines.map(l => l.bbox))
          }
        }

        chunks.push({
          id: randomUUID(),
          content: chunkContent,
          pageNum: page.pageNum,
          bboxJson
        })
      }

      currentIdx = endIdx - overlapBytes
      if (currentIdx < 0) currentIdx = 0
      if (endIdx === textLen) break
    }
  }

  return chunks
}
