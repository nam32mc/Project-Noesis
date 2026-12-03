import React, { useState, useMemo } from 'react'
import ReactMarkdown, { defaultUrlTransform, type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import 'katex/dist/katex.min.css'
import { Check, Copy, Sparkles, ExternalLink, Loader2 } from 'lucide-react'
import type { SourceRef } from '@shared/types'
import { maskStreamingHtml, VISUAL_STREAM_PLACEHOLDER } from '@shared/visual-lesson'
import { useWorkspaceStore } from '../../stores/workspaceStore'
import { CitationTag } from './CitationTag'

interface MarkdownViewProps {
  content: string
  sources?: SourceRef[]
}

const REMARK_PLUGINS = [remarkGfm, remarkMath]
const REHYPE_PLUGINS: NonNullable<React.ComponentProps<typeof ReactMarkdown>['rehypePlugins']> = [
  [rehypeKatex, { strict: false, throwOnError: false, errorColor: '#f59e0b' }]
]

const urlTransform = (u: string): string =>
  u.startsWith('cite:') || u.startsWith('lesson:') ? u : defaultUrlTransform(u)

const pre = (t: string): string =>
  t.replace(/\[(C\d+)\]/g, (_m, r: string) => `[${r.slice(1)}](cite:${r})`)

function extractTextFromChildren(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(extractTextFromChildren).join('')
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractTextFromChildren(node.props.children)
  }
  return ''
}

const MarkdownViewInner: React.FC<MarkdownViewProps> = ({ content, sources }) => {
  const preparedText = useMemo(() => {
    const { cleanText } = maskStreamingHtml(content)
    return pre(cleanText)
  }, [content])

  const components = useMemo<Components>(
    () => ({
      p({ children }) {
        const text = extractTextFromChildren(children)
        if (text.includes(VISUAL_STREAM_PLACEHOLDER)) {
          return (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                margin: '0.6em 0',
                padding: '10px 12px',
                borderRadius: '8px',
                background: 'rgba(14, 99, 156, 0.12)',
                border: '1px solid rgba(14, 99, 156, 0.35)',
                color: 'var(--text-strong)',
                fontSize: '12px'
              }}
            >
              <Loader2
                size={15}
                className="animate-spin"
                style={{ color: 'var(--accent)', flexShrink: 0 }}
              />
              <span>Đang thiết kế bài giảng trực quan &amp; đồ thị tương tác...</span>
            </div>
          )
        }
        return <p>{children}</p>
      },
      a({ href, children }) {
        if (href?.startsWith('cite:')) {
          return <CitationTag refId={href.slice(5)} sources={sources} />
        }
        if (href?.startsWith('lesson:')) {
          const lessonId = href.slice('lesson:'.length)
          const titleText = extractTextFromChildren(children).trim() || 'Bài giảng trực quan'
          return (
            <button
              type="button"
              onClick={() => void useWorkspaceStore.getState().openLesson(lessonId, titleText)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                width: '100%',
                margin: '4px 0',
                padding: '10px 12px',
                borderRadius: '8px',
                background: 'rgba(245, 158, 11, 0.08)',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                color: 'var(--text-strong)',
                textAlign: 'left',
                cursor: 'pointer',
                transition: 'background 0.15s ease, border-color 0.15s ease'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(245, 158, 11, 0.16)'
                e.currentTarget.style.borderColor = '#f59e0b'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(245, 158, 11, 0.08)'
                e.currentTarget.style.borderColor = 'rgba(245, 158, 11, 0.35)'
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <span
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '28px',
                    height: '28px',
                    borderRadius: '6px',
                    background: 'rgba(245, 158, 11, 0.18)',
                    color: '#f59e0b',
                    flexShrink: 0
                  }}
                >
                  <Sparkles size={15} />
                </span>
                <span
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '2px',
                    minWidth: 0
                  }}
                >
                  <span
                    style={{
                      fontSize: '13px',
                      fontWeight: 600,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {children}
                  </span>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    Bài giảng tương tác HTML (lưu tạm) — Nhấn để mở ở khung giữa
                  </span>
                </span>
              </span>
              <ExternalLink size={14} style={{ color: '#f59e0b', flexShrink: 0 }} />
            </button>
          )
        }
        return (
          <a href={href} target="_blank" rel="noreferrer">
            {children}
          </a>
        )
      },
      code({ className, children, ...props }) {
        const match = /language-(\w+)/.exec(className || '')
        const codeText = String(children).replace(/\n$/, '')
        const isInline = !match && !String(children).includes('\n')

        if (isInline) {
          return (
            <code className={className} {...props}>
              {children}
            </code>
          )
        }

        return <CodeBlock language={match ? match[1] : ''} value={codeText} />
      }
    }),
    [sources]
  )

  return (
    <div
      className="markdown-content"
      style={{
        fontSize: '13px',
        lineHeight: '1.6',
        color: 'var(--text)',
        userSelect: 'text',
        wordBreak: 'break-word'
      }}
    >
      <ReactMarkdown
        remarkPlugins={REMARK_PLUGINS}
        rehypePlugins={REHYPE_PLUGINS}
        urlTransform={urlTransform}
        components={components}
      >
        {preparedText}
      </ReactMarkdown>
    </div>
  )
}

export const MarkdownView = React.memo(MarkdownViewInner)
MarkdownView.displayName = 'MarkdownView'

const CodeBlock: React.FC<{ language: string; value: string }> = ({ language, value }) => {
  const [copied, setCopied] = useState(false)

  const handleCopy = (): void => {
    void navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const isLatex = (language || '').toLowerCase() === 'latex'
  const copyLabel = copied ? 'Đã sao chép' : isLatex ? 'Sao chép LaTeX' : 'Sao chép'

  return (
    <div
      style={{
        position: 'relative',
        background: 'var(--bg-card)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius)',
        margin: '0.8em 0',
        overflow: 'hidden'
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '4px 10px',
          background: 'var(--bg-active)',
          fontSize: '11px',
          color: 'var(--text-muted)',
          borderBottom: '1px solid var(--border)'
        }}
      >
        <span>{language || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            background: 'transparent',
            border: 'none',
            color: 'inherit',
            cursor: 'pointer',
            fontSize: '11px',
            padding: 0
          }}
        >
          {copied ? <Check size={12} style={{ color: 'var(--success)' }} /> : <Copy size={12} />}
          <span>{copyLabel}</span>
        </button>
      </div>
      <pre
        style={{
          margin: 0,
          padding: '10px',
          overflowX: 'auto',
          fontFamily: 'var(--font-mono)',
          fontSize: '12px',
          lineHeight: '1.4'
        }}
      >
        <code>{value}</code>
      </pre>
    </div>
  )
}
