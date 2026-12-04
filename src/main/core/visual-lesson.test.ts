import { describe, it, expect } from 'vitest'
import {
  LessonCache,
  VISUAL_STREAM_PLACEHOLDER,
  buildPreviousLessonSnippet,
  extractVisualLesson,
  maskStreamingHtml,
  stripInjectedLessonScripts,
  wrapLessonHtml
} from '../../shared/visual-lesson'

describe('visual-lesson', () => {
  it('extracts closed html block, preserves citations and replaces fence with lesson card link', () => {
    const md = `Đạo hàm biểu thị độ dốc tiếp tuyến tại điểm $x_0$ [C1].

\`\`\`html
<!doctype html>
<html>
<head><title>Đạo hàm &amp; Tiếp tuyến</title></head>
<body><canvas id="c"></canvas><script>console.log('$1');</script></body>
</html>
\`\`\`

Hãy kéo thanh trượt để quan sát.`

    const { contentForChat, lesson } = extractVisualLesson(md, 'id-1', 'Fallback')
    expect(lesson).not.toBeNull()
    expect(lesson?.id).toBe('id-1')
    expect(lesson?.title).toBe('Đạo hàm & Tiếp tuyến')
    expect(lesson?.html).toContain('noesis:lesson-shortcut')
    expect(lesson?.html).toContain("console.log('$1')")
    expect(contentForChat).toContain('[C1]')
    expect(contentForChat).toContain('[Đạo hàm & Tiếp tuyến](lesson:id-1)')
    expect(contentForChat).toContain('Hãy kéo thanh trượt để quan sát.')
    expect(contentForChat).not.toContain('<canvas')
  })

  it('wraps bare html fragments with full document, dark style and injected scripts', () => {
    const fragment = '<h1>Biểu đồ hàm số bậc hai</h1><canvas id="g"></canvas>'
    const { title, html } = wrapLessonHtml(fragment)
    expect(title).toBe('Biểu đồ hàm số bậc hai')
    expect(html).toContain('<!doctype html>')
    expect(html).toContain('background:#1e1e1e')
    expect(html).toContain('noesis-runtime-err')
    expect(html).toContain('noesis:lesson-shortcut')
    expect(html).toContain(fragment)
  })

  it('auto-heals truncated html code blocks missing closing fence and closing tags', () => {
    const truncated = `Giải thích ngắn về ma trận [C2].

\`\`\`html
<!doctype html>
<html><head><title>Phép biến đổi tuyến tính</title></head>
<body><canvas id="cv"></canvas><script>const x = 1; const y = 2; // truncated mid stream`

    const { contentForChat, lesson } = extractVisualLesson(truncated, 'id-trunc')
    expect(lesson).not.toBeNull()
    expect(lesson?.title).toBe('Phép biến đổi tuyến tính')
    expect(lesson?.html.endsWith('</script></body></html>')).toBe(true)
    expect(contentForChat).toContain('[C2]')
    expect(contentForChat).toContain('[Phép biến đổi tuyến tính](lesson:id-trunc)')
  })

  it('adds default Vietnamese intro when model outputs only an html block', () => {
    const onlyHtml = `\`\`\`html
<div id="app"><h2>Tích phân xác định</h2><svg width="200" height="100"></svg></div>
\`\`\``

    const { contentForChat, lesson } = extractVisualLesson(onlyHtml, 'id-only')
    expect(lesson).not.toBeNull()
    expect(lesson?.title).toBe('Tích phân xác định')
    expect(contentForChat).toContain('Mình đã thiết kế bài giảng trực quan tương tác cho bạn')
    expect(contentForChat).toContain('[Tích phân xác định](lesson:id-only)')
  })

  it('masks streaming html blocks while keeping normal markdown unchanged', () => {
    const normal = 'Công thức Euler: $e^{i\\pi} + 1 = 0$ [C1].'
    expect(maskStreamingHtml(normal)).toEqual({ cleanText: normal, isGeneratingHtml: false })

    const streaming = 'Giới thiệu ngắn [C1].\n\n```html\n<!doctype html><html><body><canvas'
    const masked = maskStreamingHtml(streaming)
    expect(masked.isGeneratingHtml).toBe(true)
    expect(masked.cleanText).toContain('Giới thiệu ngắn [C1].')
    expect(masked.cleanText).toContain(VISUAL_STREAM_PLACEHOLDER)
    expect(masked.cleanText).not.toContain('<canvas')
  })

  it('evicts least-recently-used lessons when exceeding maxSize and refreshes LRU on get', () => {
    const cache = new LessonCache(2, 60_000)
    cache.set({ id: 'a', title: 'A', html: '<p>A</p>', createdAt: 1 }, 1000)
    cache.set({ id: 'b', title: 'B', html: '<p>B</p>', createdAt: 2 }, 1001)

    // Touch 'a' so 'b' becomes least-recently-used
    expect(cache.get('a', 1002)?.id).toBe('a')

    cache.set({ id: 'c', title: 'C', html: '<p>C</p>', createdAt: 3 }, 1003)
    expect(cache.size(1003)).toBe(2)
    expect(cache.get('b', 1004)).toBeNull()
    expect(cache.get('a', 1004)?.id).toBe('a')
    expect(cache.get('c', 1004)?.id).toBe('c')
  })

  it('expires lessons automatically after ttlMs', () => {
    const cache = new LessonCache(5, 1000)
    cache.set({ id: 'exp', title: 'Expired', html: '<p>1</p>', createdAt: 10 }, 5000)
    expect(cache.get('exp', 5999)?.id).toBe('exp')
    expect(cache.get('exp', 6000)).toBeNull()
    expect(cache.size(6000)).toBe(0)
  })

  it('strips leaked PHẦN 1 / PHẦN 2 section headers from chat prose', () => {
    const md = `PHẦN 1 — Lời dẫn & Tóm tắt cốt lõi

Vectơ xoắn kết hợp quay và tịnh tiến [C1].

**PHẦN 2 — Minh họa tương tác**

\`\`\`html
<!doctype html><html><head><title>Vectơ Xoắn</title></head><body><canvas id="c"></canvas></body></html>
\`\`\``

    const { contentForChat, lesson } = extractVisualLesson(md, 'id-hdr')
    expect(lesson).not.toBeNull()
    expect(contentForChat).not.toContain('PHẦN 1')
    expect(contentForChat).not.toContain('PHẦN 2')
    expect(contentForChat).toContain('Vectơ xoắn kết hợp quay và tịnh tiến [C1].')
    expect(contentForChat).toContain('[Vectơ Xoắn](lesson:id-hdr)')
  })

  it('replaces truncated unclosed <script> with clear Context Length error banner', () => {
    const broken = `Giải thích ngắn.\n\n\`\`\`html\n<!doctype html><html><head><title>Đồ thị</title></head><body><canvas id="c"></canvas><script>function draw() { const a = `

    const { lesson } = extractVisualLesson(broken, 'id-cut')
    expect(lesson).not.toBeNull()
    expect(lesson?.html).not.toContain('function draw() { const a =')
    expect(lesson?.html).toContain('Context Length')
    expect(lesson?.html.endsWith('</script></body></html>')).toBe(true)
  })

  it('auto-inserts missing <canvas id="cv"> when script queries canvas inside scene container', () => {
    const qwenBuggyHtml = `<!DOCTYPE html><html lang="vi"><head><title>Robot</title></head><body>
      <div class="canvas-box" id="scene"><!-- Canvas sẽ được vẽ bằng JS --></div>
      <script>const c = document.getElementById('scene').querySelector('canvas'); const ctx = c.getContext('2d');</script>
    </body></html>`

    const { html } = wrapLessonHtml(qwenBuggyHtml)
    expect(html).toContain(
      '<div class="canvas-box" id="scene"><canvas id="cv" width="760" height="360"></canvas>'
    )
    expect(html).toContain('canvas,svg{max-width:100%;height:auto;}')
  })

  it('auto-inserts <canvas id="cv"> when script uses document.getElementById("cv")', () => {
    const buggy = `<!doctype html><html><head><title>Test</title></head><body><script>const cv = document.getElementById('cv'); cv.width = 760; const ctx = cv.getContext('2d');</script></body></html>`
    const { html } = wrapLessonHtml(buggy)
    expect(html).toContain('<canvas id="cv" width="760" height="360"></canvas>')
  })

  it('preserves tail <script> logic in buildPreviousLessonSnippet for long HTML', () => {
    const padding = '/* css */ '.repeat(400)
    const longHtml = `<!doctype html><html><head><title>SE3</title><style>${padding}</style></head><body><canvas id="cv"></canvas><script>function drawGyroVector(omega) { return omega * 2; }</script></body></html>`
    const snippet = buildPreviousLessonSnippet(longHtml, 1000)

    expect(snippet.length).toBeLessThanOrEqual(1050)
    expect(snippet).toContain('<title>SE3</title>')
    expect(snippet).toContain('drawGyroVector(omega)')
  })

  it('includes error postMessage hook and cleanly strips injected tags', () => {
    const { html } = wrapLessonHtml('<canvas id="c"></canvas>')
    expect(html).toContain('noesis:lesson-error')
    const stripped = stripInjectedLessonScripts(html)
    expect(stripped).not.toContain('data-noesis-injected')
    expect(stripped).not.toContain('noesis:lesson-error')
    expect(stripped).toContain('<canvas id="c"></canvas>')
  })

  it('auto-injects offline Chart.js, Math.js, and KaTeX asset tags when referenced in custom HTML', () => {
    const raw = `<!doctype html><html><head><title>Chart</title></head><body><canvas id="cv"></canvas><script>new Chart(ctx, {}); const v = math.evaluate('2+2'); katex.render('x^2', el);</script></body></html>`
    const { html } = wrapLessonHtml(raw)
    expect(html).toContain('noesis-lesson://assets/chart.umd.js')
    expect(html).toContain('noesis-lesson://assets/math.js')
    expect(html).toContain('noesis-lesson://assets/katex.min.js')
    expect(html).toContain('noesis-lesson://assets/katex.min.css')
    expect(stripInjectedLessonScripts(html)).not.toContain('noesis-lesson://assets/')
  })
})
