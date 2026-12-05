export interface MathSegment {
  type: 'text' | 'inline' | 'display'
  content: string
}

const DELIMITED_RE =
  /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|(?<!\\)\$(?!\$)(?:\\.|[^$\\])+?(?<!\\)\$)/g

// Nhận diện ký hiệu toán học thuần (không có $...$) mà LLM hay sinh trong JSON:
// - Chỉ số dưới/trên có ngoặc nhọn: a_{tq}, x^{n+1}, 10^{-3}
// - Chỉ số dưới/trên ngắn sau 1 ký tự chữ: L_t, L_2, a_pq, x^2, A^T (tránh khớp snake_case như algo_stepper, file_id)
// - Lệnh LaTeX cơ bản: \frac{a}{b}, \sqrt{x}, \neq, \le, \ge, \alpha...
const BARE_MATH_RE =
  /(\\frac\{[^{}]+\}\{[^{}]+\}|\\sqrt\{[^{}]+\}|\\(?:neq|le|ge|leq|geq|times|cdot|approx|pm|to|leftarrow|rightarrow|Leftrightarrow|alpha|beta|gamma|delta|Delta|lambda|theta|sigma|Sigma|omega|pi|infty)\b|(?<![A-Za-z0-9_])(?:[A-Za-z]|[0-9]+)(?:_\{[A-Za-z0-9,+-]+\}|\^\{[A-Za-z0-9,+-]+\}|_[A-Za-z0-9]{1,2}(?![A-Za-z0-9_])|\^[A-Za-z0-9]{1,2}(?![A-Za-z0-9_]))+)/g

export function normalizeBareLatex(expr: string): string {
  // Bọc chỉ số 2 ký tự không ngoặc nhọn: a_pq -> a_{pq}, x^10 -> x^{10}
  return expr
    .replace(/_([A-Za-z0-9]{2})(?![A-Za-z0-9_])/g, '_{$1}')
    .replace(/\^([A-Za-z0-9]{2})(?![A-Za-z0-9_])/g, '^{$1}')
}

function splitBareMath(plain: string): MathSegment[] {
  const out: MathSegment[] = []
  let lastIndex = 0
  BARE_MATH_RE.lastIndex = 0

  let match: RegExpExecArray | null
  while ((match = BARE_MATH_RE.exec(plain)) !== null) {
    if (match.index > lastIndex) {
      out.push({ type: 'text', content: plain.slice(lastIndex, match.index) })
    }
    out.push({ type: 'inline', content: normalizeBareLatex(match[0]) })
    lastIndex = match.index + match[0].length
  }

  if (lastIndex < plain.length) {
    out.push({ type: 'text', content: plain.slice(lastIndex) })
  }
  return out
}

/**
 * Tách chuỗi văn bản (có thể pha trộn tiếng Việt, $...$, $$...$$, \(...\), \[...\]
 * và ký hiệu toán thuần như a_{tq}, L_t, a_pq, x^2) thành các đoạn text/math để render bằng KaTeX.
 */
export function parseMathText(input: string): MathSegment[] {
  if (!input) return []
  const segments: MathSegment[] = []
  let lastIndex = 0
  DELIMITED_RE.lastIndex = 0

  let match: RegExpExecArray | null
  while ((match = DELIMITED_RE.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push(...splitBareMath(input.slice(lastIndex, match.index)))
    }
    const token = match[0]
    if (token.startsWith('$$') && token.endsWith('$$')) {
      segments.push({ type: 'display', content: token.slice(2, -2).trim() })
    } else if (token.startsWith('\\[') && token.endsWith('\\]')) {
      segments.push({ type: 'display', content: token.slice(2, -2).trim() })
    } else if (token.startsWith('\\(') && token.endsWith('\\)')) {
      segments.push({ type: 'inline', content: token.slice(2, -2).trim() })
    } else if (token.startsWith('$') && token.endsWith('$')) {
      segments.push({ type: 'inline', content: token.slice(1, -1).trim() })
    } else {
      segments.push({ type: 'text', content: token })
    }
    lastIndex = match.index + token.length
  }

  if (lastIndex < input.length) {
    segments.push(...splitBareMath(input.slice(lastIndex)))
  }

  return segments
}
