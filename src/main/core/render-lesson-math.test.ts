import { describe, it, expect } from 'vitest'
import { renderLessonMathInHtml } from './render-lesson-math'

describe('render-lesson-math', () => {
  it('converts inline and display LaTeX formulas into MathML outside tags', () => {
    const html =
      '<h3>Vectơ Xoắn ($\\xi$)</h3><p>Công thức: $\\vec{v}_P = \\vec{\\omega} \\times \\vec{r} + \\vec{v}$</p><div>$$f\'(x) = 2x$$</div>'
    const rendered = renderLessonMathInHtml(html)

    expect(rendered).toContain('<math')
    expect(rendered).toContain('display="block"')
    expect(rendered).not.toContain('$\\xi$')
    expect(rendered).not.toContain('$\\vec{v}_P')
    expect(rendered).not.toContain('$$f')
  })

  it('preserves script, style, title and HTML tag attributes untouched', () => {
    const html =
      '<head><title>Đạo hàm $f(x)$</title></head><body><div data-tex="$x^2$"><label>Biến $\\theta$</label></div><script>const msg = "$1 + $2"; const x = `$a$`;</script></body>'
    const rendered = renderLessonMathInHtml(html)

    expect(rendered).toContain('<title>Đạo hàm $f(x)$</title>')
    expect(rendered).toContain('data-tex="$x^2$"')
    expect(rendered).toContain("const msg = \"$1 + $2\"; const x = `$a$`;")
    expect(rendered).not.toContain('$\\theta$')
    expect(rendered).toContain('<math')
  })

  it('ignores plain currency amounts like $100 or $12.50', () => {
    const html = '<p>Giá $100 hoặc $12.50 và công thức $x + 1$</p>'
    const rendered = renderLessonMathInHtml(html)

    expect(rendered).toContain('$100')
    expect(rendered).toContain('$12.50')
    expect(rendered).not.toContain('$x + 1$')
    expect(rendered).toContain('<math')
  })

  it('returns plain html unchanged when no dollar sign is present', () => {
    const html = '<div><canvas id="c"></canvas></div>'
    expect(renderLessonMathInHtml(html)).toBe(html)
  })

  it('supports \\(...\\) and \\[...\\] delimiters while protecting <svg> elements untouched', () => {
    const html =
      '<p>Inline \\(\\alpha + \\beta\\) và block \\[M(\\theta) > 0\\]</p><svg><text x="10" y="20">$\\omega$</text></svg>'
    const rendered = renderLessonMathInHtml(html)

    expect(rendered).toContain('<math')
    expect(rendered).toContain('display="block"')
    expect(rendered).not.toContain('\\(\\alpha')
    expect(rendered).not.toContain('\\[M(')
    expect(rendered).toContain('<svg><text x="10" y="20">$\\omega$</text></svg>')
  })
})
