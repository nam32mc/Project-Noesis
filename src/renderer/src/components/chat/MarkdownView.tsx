import React, { useState } from 'react'
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import 'katex/dist/katex.min.css'
import { Check, Copy } from 'lucide-react'
import type { SourceRef } from '@shared/types'
import { CitationTag } from './CitationTag'

interface MarkdownViewProps {
  content: string
  sources?: SourceRef[]
}

const pre = (t: string): string =>
  t.replace(/\[(C\d+)\]/g, (_m, r: string) => `[${r.slice(1)}](cite:${r})`)

export const MarkdownView: React.FC<MarkdownViewProps> = ({ content, sources }) => {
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
      <style>{`
        .markdown-content p {
          margin: 0 0 0.8em 0;
        }
        .markdown-content p:last-child {
          margin-bottom: 0;
        }
        .markdown-content h1, .markdown-content h2, .markdown-content h3, .markdown-content h4 {
          color: var(--text-strong);
          margin-top: 1em;
          margin-bottom: 0.5em;
          font-weight: 600;
        }
        .markdown-content h1 { font-size: 16px; }
        .markdown-content h2 { font-size: 15px; }
        .markdown-content h3 { font-size: 14px; }
        .markdown-content ul, .markdown-content ol {
          margin: 0 0 0.8em 0;
          padding-left: 20px;
        }
        .markdown-content li {
          margin-bottom: 0.3em;
        }
        .markdown-content blockquote {
          border-left: 3px solid var(--accent);
          margin: 0.8em 0;
          padding: 4px 12px;
          background: rgba(14, 99, 156, 0.1);
          color: var(--text-muted);
        }
        .markdown-content code:not(pre code) {
          background: var(--bg-hover);
          color: #e5c07b;
          padding: 2px 4px;
          border-radius: 3px;
          font-family: var(--font-mono);
          font-size: 12px;
        }
        .markdown-content table {
          border-collapse: collapse;
          width: 100%;
          margin: 0.8em 0;
        }
        .markdown-content th, .markdown-content td {
          border: 1px solid var(--border);
          padding: 6px 10px;
          text-align: left;
        }
        .markdown-content th {
          background: var(--bg-hover);
        }
      `}</style>

      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        urlTransform={(u) => (u.startsWith('cite:') ? u : defaultUrlTransform(u))}
        components={{
          a({ href, children }) {
            if (href?.startsWith('cite:')) {
              return <CitationTag refId={href.slice(5)} sources={sources} />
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
        }}
      >
        {pre(content)}
      </ReactMarkdown>
    </div>
  )
}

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
