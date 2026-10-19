import { promises as fs } from 'fs'
import JSZip from 'jszip'

export interface PptxSlideData {
  index: number
  title: string
  paragraphs: string[]
}

export async function getPptxSlides(absPath: string): Promise<{ slides: PptxSlideData[] }> {
  const data = await fs.readFile(absPath)
  const zip = await JSZip.loadAsync(data)

  const slideFiles = Object.keys(zip.files).filter((name) =>
    /^ppt\/slides\/slide\d+\.xml$/i.test(name)
  )

  slideFiles.sort((a, b) => {
    const na = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || '0', 10)
    const nb = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || '0', 10)
    return na - nb
  })

  const slides: PptxSlideData[] = []

  for (let i = 0; i < slideFiles.length; i++) {
    const fileName = slideFiles[i]
    const xml = await zip.files[fileName].async('text')

    const paragraphMatches = xml.match(/<a:p[\s\S]*?<\/a:p>/gi) || []
    const paragraphs: string[] = []

    for (const pXml of paragraphMatches) {
      const textMatches = pXml.match(/<a:t[^>]*>([\s\S]*?)<\/a:t>/gi) || []
      const text = textMatches
        .map((tXml) => tXml.replace(/<[^>]+>/g, ''))
        .join('')
        .trim()
      if (text.length > 0) {
        paragraphs.push(text)
      }
    }

    const title = paragraphs.length > 0 ? paragraphs[0] : `Slide ${i + 1}`
    const body = paragraphs.length > 1 ? paragraphs.slice(1) : paragraphs

    slides.push({
      index: i + 1,
      title,
      paragraphs: body
    })
  }

  return { slides }
}
