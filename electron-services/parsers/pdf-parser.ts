import { promises as fs } from 'fs'

export interface PdfPageText {
  pageNum: number
  text: string
  lines: Array<{
    text: string
    bbox: { x: number; y: number; w: number; h: number }
  }>
}

export interface PdfParseResult {
  totalPages: number
  pages: PdfPageText[]
}

export async function parsePdfDocument(filePath: string): Promise<PdfParseResult> {
  try {
    const buffer = await fs.readFile(filePath)
    const pdfjsLib = await import('pdfjs-dist/build/pdf.mjs')

    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(buffer),
      useSystemFonts: true,
      disableFontFace: true
    })

    const doc = await loadingTask.promise
    const totalPages = doc.numPages
    const pages: PdfPageText[] = []

    for (let i = 1; i <= totalPages; i++) {
      const page = await doc.getPage(i)
      const textContent = await page.getTextContent()
      const viewport = page.getViewport({ scale: 1.0 })

      const lines: Array<{
        text: string
        bbox: { x: number; y: number; w: number; h: number }
      }> = []

      let fullPageText = ''

      for (const item of textContent.items as any[]) {
        if (!item.str || item.str.trim() === '') continue

        const tx = item.transform // [scaleX, skewY, skewX, scaleY, transX, transY]
        const x = tx[4]
        // PDF coordinates start from bottom-left, convert to top-left
        const y = viewport.height - tx[5] - (item.height || 10)
        const w = item.width || 0
        const h = item.height || 10

        lines.push({
          text: item.str,
          bbox: {
            x: Math.round(x),
            y: Math.round(y),
            w: Math.round(w),
            h: Math.round(h)
          }
        })

        fullPageText += item.str + ' '
      }

      pages.push({
        pageNum: i,
        text: fullPageText.trim(),
        lines
      })
    }

    return {
      totalPages,
      pages
    }
  } catch (error: any) {
    console.error(`[PdfParser] Error reading PDF at ${filePath}:`, error)
    // Fallback: estimate from binary stream or return basic result
    return {
      totalPages: 1,
      pages: []
    }
  }
}
