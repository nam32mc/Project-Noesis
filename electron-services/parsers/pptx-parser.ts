import { promises as fs } from 'fs'
import JSZip from 'jszip'

export interface PptxSlide {
  slideNumber: number
  title: string
  paragraphs: string[]
  rawText: string
}

export interface PptxParseResult {
  totalSlides: number
  slides: PptxSlide[]
}

export async function parsePptxSlides(filePath: string): Promise<PptxParseResult> {
  try {
    const buffer = await fs.readFile(filePath)
    const zip = await JSZip.loadAsync(buffer)

    // Slide files are located at ppt/slides/slide1.xml, slide2.xml, etc.
    const slideFileNames = Object.keys(zip.files).filter((name) =>
      /^ppt\/slides\/slide\d+\.xml$/i.test(name)
    )

    // Sort slides numerically: slide1.xml, slide2.xml, ..., slide10.xml
    slideFileNames.sort((a, b) => {
      const numA = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || '0', 10)
      const numB = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || '0', 10)
      return numA - numB
    })

    const slides: PptxSlide[] = []

    for (let i = 0; i < slideFileNames.length; i++) {
      const fileName = slideFileNames[i]
      const xmlContent = await zip.files[fileName].async('text')

      // Extract paragraphs from <a:p>...</a:p>
      // Inside each <a:p>, text segments are enclosed in <a:t>...</a:t>
      const paragraphMatches = xmlContent.match(/<a:p[\s\S]*?<\/a:p>/gi) || []
      const paragraphs: string[] = []

      for (const pXml of paragraphMatches) {
        const textMatches = pXml.match(/<a:t[^>]*>([\s\S]*?)<\/a:t>/gi) || []
        const fullParagraphText = textMatches
          .map((tXml) => tXml.replace(/<[^>]+>/g, ''))
          .join('')
          .trim()

        if (fullParagraphText.length > 0) {
          paragraphs.push(fullParagraphText)
        }
      }

      // Title is usually the first non-empty paragraph
      const title = paragraphs.length > 0 ? paragraphs[0] : `Slide ${i + 1}`
      const bodyParagraphs = paragraphs.length > 1 ? paragraphs.slice(1) : paragraphs

      slides.push({
        slideNumber: i + 1,
        title,
        paragraphs: bodyParagraphs,
        rawText: paragraphs.join('\n')
      })
    }

    return {
      totalSlides: slides.length,
      slides
    }
  } catch (error: any) {
    console.error(`[PptxParser] Error parsing PPTX at ${filePath}:`, error)
    throw new Error(`Failed to parse PPTX presentation: ${error?.message || String(error)}`)
  }
}
