import mammoth from 'mammoth'

export async function getDocxHtml(absPath: string): Promise<{ html: string }> {
  const result = await mammoth.convertToHtml({ path: absPath })
  return { html: result.value }
}
