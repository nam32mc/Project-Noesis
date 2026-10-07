import mammoth from 'mammoth'
import { promises as fs } from 'fs'

export interface DocxParseResult {
  html: string
  messages: string[]
}

export async function parseDocxToHtml(filePath: string): Promise<DocxParseResult> {
  try {
    const buffer = await fs.readFile(filePath)
    const result = await mammoth.convertToHtml(
      { buffer },
      {
        styleMap: [
          "p[style-name='Title'] => h1:fresh",
          "p[style-name='Heading 1'] => h1:fresh",
          "p[style-name='Heading 2'] => h2:fresh",
          "p[style-name='Heading 3'] => h3:fresh",
          "p[style-name='Heading 4'] => h4:fresh",
          "r[style-name='Strong'] => strong",
          "p[style-name='Quote'] => blockquote:fresh"
        ]
      }
    )

    const messages = result.messages.map((m) => `${m.type}: ${m.message}`)
    return {
      html: result.value,
      messages
    }
  } catch (error: any) {
    console.error(`[WordParser] Error parsing DOCX at ${filePath}:`, error)
    throw new Error(`Failed to parse DOCX document: ${error?.message || String(error)}`)
  }
}

export async function extractDocxRawText(filePath: string): Promise<string> {
  try {
    const buffer = await fs.readFile(filePath)
    const result = await mammoth.extractRawText({ buffer })
    return result.value
  } catch (error: any) {
    console.error(`[WordParser] Error extracting raw text from DOCX:`, error)
    throw new Error(`Failed to extract text from DOCX: ${error?.message || String(error)}`)
  }
}
