import katex from 'katex'

const HTML_PROTECTED_RE =
  /(<!--[\s\S]*?-->|<script\b[\s\S]*?(?:<\/script>|$)|<style\b[\s\S]*?(?:<\/style>|$)|<title\b[\s\S]*?(?:<\/title>|$)|<textarea\b[\s\S]*?(?:<\/textarea>|$)|<[^>]+>)/gi

const MATH_TOKEN_RE = /\$\$([\s\S]+?)\$\$|(?<!\\)\$(?!\$|\s)([^\n$]+?)(?<!\\|\s)\$(?!\$|\d)/g
const CURRENCY_ONLY_RE = /^\s*\d+(?:[.,]\d+)?\s*$/

function renderMathInTextSegment(segment: string): string {
  if (!segment.includes('$')) return segment

  return segment.replace(
    MATH_TOKEN_RE,
    (full: string, blockTex?: string, inlineTex?: string): string => {
      if (blockTex !== undefined) {
        const trimmed = blockTex.trim()
        if (!trimmed) return full
        return katex.renderToString(trimmed, {
          displayMode: true,
          throwOnError: false,
          output: 'mathml'
        })
      }

      if (inlineTex !== undefined) {
        const trimmed = inlineTex.trim()
        if (!trimmed || CURRENCY_ONLY_RE.test(trimmed)) return full
        return katex.renderToString(trimmed, {
          displayMode: false,
          throwOnError: false,
          output: 'mathml'
        })
      }

      return full
    }
  )
}

export function renderLessonMathInHtml(html: string): string {
  if (!html.includes('$')) return html

  const parts = html.split(HTML_PROTECTED_RE)
  return parts
    .map((part, idx) => (idx % 2 === 1 ? part : renderMathInTextSegment(part)))
    .join('')
}
