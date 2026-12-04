import type { VisualLesson } from './types'

export const VISUAL_STREAM_PLACEHOLDER = ':::noesis-visual-loading:::'

const CLOSED_HTML_FENCE_RE = /```(?:html|htm|noesis-html)\s*\r?\n([\s\S]*?)```/i
const CLOSED_HTML_FENCE_GLOBAL_RE =
  /```(?:html|htm|noesis-html|noesis-spec|visual-spec)\s*\r?\n[\s\S]*?```/gi
const OPEN_HTML_FENCE_RE = /```(?:html|htm|noesis-html)\s*\r?\n([\s\S]{80,})$/i
const STREAM_OPEN_FENCE_RE = /```(?:html|htm|noesis-html|noesis-spec|visual-spec)\b[\s\S]*$/i
const HTML_HINT_RE = /<(?:html|body|canvas|svg|div|style|script)\b/i

const INJECTED_HEAD_SCRIPT = `<style data-noesis-injected="1">html,body{color-scheme:dark;}canvas,svg{max-width:100%;height:auto;}math{font-size:1.06em;}</style><script data-noesis-injected="1">(function(){function showErr(m){var id='noesis-runtime-err';var el=document.getElementById(id);if(!el){el=document.createElement('div');el.id=id;el.style.cssText='position:fixed;bottom:10px;left:10px;right:10px;background:#3a1d1d;color:#ffb4b4;border:1px solid #f14c4c;border-radius:6px;padding:8px 12px;font:12px/1.4 sans-serif;z-index:99999;word-break:break-word;';document.body&&document.body.appendChild(el);}el.textContent='Lỗi script bài giảng: '+m;parent.postMessage({type:'noesis:lesson-error',message:String(m)},'*');}window.addEventListener('error',function(e){showErr(e.message||'Runtime error');});window.addEventListener('unhandledrejection',function(e){showErr(e.reason&&e.reason.message?e.reason.message:String(e.reason||'Unhandled rejection'));});window.addEventListener('keydown',function(e){if(!(e.ctrlKey||e.metaKey))return;var k=(e.key||'').toLowerCase();if(k==='w'||k==='k'||k==='b'||k==='o'||e.key==='Tab'){e.preventDefault();parent.postMessage({type:'noesis:lesson-shortcut',key:e.key,shiftKey:!!e.shiftKey},'*');}},true);})();</script>`

const TRUNCATED_SCRIPT_FALLBACK = `<script>window.dispatchEvent(new ErrorEvent('error',{message:'Bài giảng bị cắt ngắn do giới hạn Context Length của mô hình cục bộ. Hãy mở LM Studio nâng Context Length lên 8192 hoặc 16384 rồi gửi lại câu hỏi.'}));</script>`

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function cleanTitleText(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
}

function extractTitle(rawHtml: string, fallbackTitle: string): string {
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(rawHtml)
  if (titleMatch) {
    const t = cleanTitleText(titleMatch[1])
    if (t) return t
  }

  const h1Match = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(rawHtml)
  if (h1Match) {
    const t = cleanTitleText(h1Match[1])
    if (t) return t
  }

  const h2Match = /<h2[^>]*>([\s\S]*?)<\/h2>/i.exec(rawHtml)
  if (h2Match) {
    const t = cleanTitleText(h2Match[1])
    if (t) return t
  }

  return cleanTitleText(fallbackTitle) || 'Bài giảng trực quan'
}

export class LessonCache {
  private readonly map = new Map<string, { lesson: VisualLesson; expiresAt: number }>()

  constructor(
    private readonly maxSize = 15,
    private readonly ttlMs = 2 * 60 * 60 * 1000
  ) {}

  private prune(now: number): void {
    for (const [key, entry] of this.map) {
      if (entry.expiresAt <= now) {
        this.map.delete(key)
      }
    }
  }

  set(lesson: VisualLesson, now = Date.now()): void {
    this.prune(now)
    if (this.map.has(lesson.id)) {
      this.map.delete(lesson.id)
    }
    while (this.map.size >= this.maxSize) {
      const oldest = this.map.keys().next().value
      if (oldest === undefined) break
      this.map.delete(oldest)
    }
    this.map.set(lesson.id, { lesson, expiresAt: now + this.ttlMs })
  }

  get(id: string, now = Date.now()): VisualLesson | null {
    const entry = this.map.get(id)
    if (!entry) return null
    if (entry.expiresAt <= now) {
      this.map.delete(id)
      return null
    }
    this.map.delete(id)
    this.map.set(id, entry)
    return entry.lesson
  }

  clear(): void {
    this.map.clear()
  }

  size(now = Date.now()): number {
    this.prune(now)
    return this.map.size
  }
}

function fixTruncatedTailScript(html: string): string {
  const openScripts = (html.match(/<script\b/gi) ?? []).length
  const closeScripts = (html.match(/<\/script>/gi) ?? []).length
  if (openScripts <= closeScripts) return html

  return html.replace(/<script\b(?![\s\S]*<\/script>)[\s\S]*$/i, () => TRUNCATED_SCRIPT_FALLBACK)
}

function stripPromptSectionHeaders(text: string): string {
  return text
    .replace(
      /^\s*(?:#{1,4}\s*)?(?:\*\*|__)?\s*PHẦN\s*[12]\s*(?:[—–\-:]|\*\*|__)[^\r\n]*$/gim,
      ''
    )
    .replace(/^\s*(?:#{1,4}\s*)?(?:\*\*|__)?\s*PHẦN\s*[12]\s*(?:\*\*|__)?\s*$/gim, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function autoHealMissingCanvas(html: string): string {
  const idByGet = /getElementById\s*\(\s*['"]([a-zA-Z0-9_-]+)['"]\s*\)/.exec(html)?.[1]
  const idAlreadyExists = idByGet
    ? new RegExp(`\\bid\\s*=\\s*["']${idByGet}["']`, 'i').test(html)
    : false
  const wantsCanvasId =
    idByGet && !idAlreadyExists && /canvas|cv|plot|graph|chart|stage|board/i.test(idByGet)
      ? idByGet
      : 'cv'

  const needsCanvas =
    /querySelector\s*\(\s*['"]canvas['"]\s*\)|getContext\s*\(\s*['"]2d['"]\s*\)|getElementById\s*\(\s*['"](?:cv|canvas)['"]\s*\)/i.test(
      html
    )
  if (!needsCanvas) return html

  if (/<canvas\b/i.test(html)) {
    // Có thẻ <canvas> nhưng thiếu id mà script gọi getElementById('cv') → gắn bổ sung id
    if (idByGet && !idAlreadyExists && /<canvas(?![^>]*\bid\s*=)/i.test(html)) {
      return html.replace(/<canvas(?![^>]*\bid\s*=)/i, `<canvas id="${wantsCanvasId}"`)
    }
    return html
  }

  const canvasTag = `<canvas id="${wantsCanvasId}" width="760" height="360"></canvas>`
  const containerRe =
    /(<div[^>]*\b(?:id\s*=\s*["']scene["']|class\s*=\s*["'][^"']*canvas[^"']*["'])[^>]*>)/i
  if (containerRe.test(html)) {
    return html.replace(containerRe, (m) => `${m}${canvasTag}`)
  }

  const userScriptRe = /<script\b(?![^>]*data-noesis-injected)/i
  if (userScriptRe.test(html)) {
    return html.replace(userScriptRe, (m) => `${canvasTag}${m}`)
  }

  return html
}

function buildOfflineLibraryTags(html: string): string {
  const tags: string[] = []
  if (/\bChart\b/.test(html) && !html.includes('chart.umd.js')) {
    tags.push('<script data-noesis-injected="1" src="noesis-lesson://assets/chart.umd.js"></script>')
  }
  if (/\bmath\./.test(html) && !html.includes('assets/math.js')) {
    tags.push('<script data-noesis-injected="1" src="noesis-lesson://assets/math.js"></script>')
  }
  if (/\bkatex\./.test(html) && !html.includes('katex.min.js')) {
    tags.push(
      '<link data-noesis-injected="1" rel="stylesheet" href="noesis-lesson://assets/katex.min.css" />',
      '<script data-noesis-injected="1" src="noesis-lesson://assets/katex.min.js"></script>'
    )
  }
  return tags.join('')
}

export function stripInjectedLessonScripts(html: string): string {
  return html
    .replace(/<link\s+data-noesis-injected="1"[^>]*\/?>/gi, '')
    .replace(/<style\s+data-noesis-injected="1"[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<script\s+data-noesis-injected="1"[^>]*>[\s\S]*?<\/script>/gi, '')
}

/**
 * Rút gọn HTML bài giảng cũ để đưa vào ngữ cảnh follow-up nhưng LUÔN giữ lại phần <script>
 * nằm ở cuối file (tránh cắt mất toàn bộ logic mô phỏng khi dùng slice(0, maxChars)).
 */
export function buildPreviousLessonSnippet(rawHtml: string, maxChars: number): string {
  const clean = stripInjectedLessonScripts(rawHtml).trim()
  if (clean.length <= maxChars) return clean

  const headBudget = Math.max(200, Math.floor(maxChars * 0.35))
  const tailBudget = Math.max(300, maxChars - headBudget - 40)
  return `${clean.slice(0, headBudget)}\n<!-- ...rút gọn phần CSS/layout giữa... -->\n${clean.slice(-tailBudget)}`
}

export function wrapLessonHtml(
  rawHtml: string,
  fallbackTitle = 'Bài giảng trực quan'
): { title: string; html: string } {
  const title = extractTitle(rawHtml, fallbackTitle)
  const libTags = buildOfflineLibraryTags(rawHtml)

  if (!/<html[\s>]/i.test(rawHtml)) {
    const safeBody = autoHealMissingCanvas(fixTruncatedTailScript(rawHtml))
    const html = `<!doctype html><html lang="vi"><head><meta charset="UTF-8" /><title>${escapeHtml(title)}</title>${INJECTED_HEAD_SCRIPT}${libTags}<style>body{margin:0;padding:20px;background:#1e1e1e;color:#e0e0e0;font-family:'Segoe UI',system-ui,sans-serif;line-height:1.5;}</style></head><body>${safeBody}</body></html>`
    return { title, html }
  }

  let out = rawHtml
  if (!out.includes('data-noesis-injected')) {
    if (/<head[^>]*>/i.test(out)) {
      out = out.replace(/<head[^>]*>/i, (m) => `${m}${INJECTED_HEAD_SCRIPT}${libTags}`)
    } else {
      out = out.replace(
        /<html[^>]*>/i,
        (m) =>
          `${m}<head><meta charset="UTF-8" /><title>${escapeHtml(title)}</title>${INJECTED_HEAD_SCRIPT}${libTags}</head>`
      )
    }
  }

  out = autoHealMissingCanvas(fixTruncatedTailScript(out))
  if (!/<\/body>/i.test(out)) {
    out += '</body>'
  }
  if (!/<\/html>/i.test(out)) {
    out += '</html>'
  }

  return { title, html: out }
}

export function extractVisualLesson(
  rawMarkdown: string,
  lessonId: string,
  fallbackTitle = 'Bài giảng trực quan'
): { contentForChat: string; lesson: VisualLesson | null } {
  let matched = CLOSED_HTML_FENCE_RE.exec(rawMarkdown)
  if (!matched) {
    const truncated = OPEN_HTML_FENCE_RE.exec(rawMarkdown)
    if (truncated && HTML_HINT_RE.test(truncated[1])) {
      matched = truncated
    }
  }

  if (!matched) {
    return { contentForChat: rawMarkdown, lesson: null }
  }

  const rawHtml = matched[1].trim()
  if (!rawHtml) {
    return { contentForChat: rawMarkdown, lesson: null }
  }

  const { title, html } = wrapLessonHtml(rawHtml, fallbackTitle)
  const lesson: VisualLesson = {
    id: lessonId,
    title,
    html,
    createdAt: Date.now()
  }

  const cardTitle = title.replace(/[[\]]/g, '')
  const cardLink = `[${cardTitle}](lesson:${lessonId})`
  const before = stripPromptSectionHeaders(rawMarkdown.slice(0, matched.index))
  const after = stripPromptSectionHeaders(rawMarkdown.slice(matched.index + matched[0].length))

  let contentForChat = ''
  if (!before && !after) {
    contentForChat = `Mình đã thiết kế bài giảng trực quan tương tác cho bạn — nhấn vào thẻ bên dưới để mở ở khung giữa nhé.\n\n${cardLink}`
  } else {
    contentForChat = [before, cardLink, after]
      .filter((part) => part.length > 0)
      .join('\n\n')
      .replace(/\n{3,}/g, '\n\n')
  }

  return { contentForChat: contentForChat.trim(), lesson }
}

export function maskStreamingHtml(text: string): {
  cleanText: string
  isGeneratingHtml: boolean
} {
  let isGeneratingHtml = false
  let cleanText = text.replace(CLOSED_HTML_FENCE_GLOBAL_RE, () => {
    isGeneratingHtml = true
    return `\n\n${VISUAL_STREAM_PLACEHOLDER}\n\n`
  })

  if (STREAM_OPEN_FENCE_RE.test(cleanText)) {
    isGeneratingHtml = true
    cleanText = cleanText.replace(STREAM_OPEN_FENCE_RE, () => `\n\n${VISUAL_STREAM_PLACEHOLDER}`)
  }

  return { cleanText, isGeneratingHtml }
}
