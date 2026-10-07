import React, { useState, useEffect } from 'react'
import { FileCode, Copy, Check, Eye, Code2, AlertCircle } from 'lucide-react'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { IndexedFile } from '../../types'

interface CodeViewerProps {
  file: IndexedFile
}

const EXTENSION_TO_LANG: Record<string, string> = {
  py: 'python',
  js: 'javascript',
  jsx: 'jsx',
  ts: 'typescript',
  tsx: 'tsx',
  html: 'html',
  htm: 'html',
  css: 'css',
  scss: 'scss',
  less: 'less',
  json: 'json',
  md: 'markdown',
  markdown: 'markdown',
  sql: 'sql',
  c: 'c',
  cpp: 'cpp',
  cc: 'cpp',
  h: 'c',
  hpp: 'cpp',
  cs: 'csharp',
  java: 'java',
  go: 'go',
  rs: 'rust',
  php: 'php',
  rb: 'ruby',
  sh: 'bash',
  bash: 'bash',
  ps1: 'powershell',
  bat: 'batch',
  cmd: 'batch',
  xml: 'xml',
  svg: 'xml',
  yaml: 'yaml',
  yml: 'yaml',
  toml: 'toml',
  ini: 'ini',
  env: 'bash',
  dockerfile: 'dockerfile'
}

export const CodeViewer: React.FC<CodeViewerProps> = ({ file }) => {
  const [content, setContent] = useState<string>('')
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<boolean>(false)
  const [viewMode, setViewMode] = useState<'code' | 'preview'>('code')

  const ext = file.filename.split('.').pop()?.toLowerCase() || ''
  const isMarkdown = ext === 'md' || ext === 'markdown'
  const language = EXTENSION_TO_LANG[ext] || 'text'

  useEffect(() => {
    let isMounted = true
    setLoading(true)
    setError(null)
    if (isMarkdown) {
      setViewMode('preview')
    } else {
      setViewMode('code')
    }

    const loadContent = async () => {
      try {
        let text = ''
        if (window.electronAPI?.readText) {
          text = await window.electronAPI.readText(file.file_path)
        } else if ((window as any).__browserFiles?.has(file.file_path)) {
          const browserFile: File = (window as any).__browserFiles.get(file.file_path)
          text = await browserFile.text()
        } else if ((window as any).__browserFiles?.has(file.filename)) {
          const browserFile: File = (window as any).__browserFiles.get(file.filename)
          text = await browserFile.text()
        } else {
          throw new Error('Không thể đọc nội dung tệp. Vui lòng mở lại thư mục.')
        }

        if (isMounted) {
          setContent(text)
          setLoading(false)
        }
      } catch (err: any) {
        console.error('[CodeViewer] Error loading file:', err)
        if (isMounted) {
          setError(err?.message || 'Lỗi đọc tệp văn bản/mã nguồn.')
          setLoading(false)
        }
      }
    }

    loadContent()

    return () => {
      isMounted = false
    }
  }, [file.file_path, file.filename, isMarkdown])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Failed to copy code:', err)
    }
  }

  const lineCount = content ? content.split('\n').length : 0
  const fileSizeStr = file.size
    ? file.size < 1024
      ? `${file.size} B`
      : `${(file.size / 1024).toFixed(1)} KB`
    : `${(new Blob([content]).size / 1024).toFixed(1)} KB`

  return (
    <div className="code-viewer-container">
      {/* 1. Header Toolbar */}
      <div className="code-toolbar">
        <div className="code-toolbar-left">
          <FileCode size={15} color="#38bdf8" />
          <span className="code-file-name" title={file.file_path}>
            {file.filename}
          </span>
          <span className="code-lang-badge">{language.toUpperCase()}</span>
          <span className="code-meta-info">
            {lineCount} dòng • {fileSizeStr}
          </span>
        </div>

        <div className="code-toolbar-right">
          {/* Markdown Switch Preview / Code */}
          {isMarkdown && (
            <div className="code-mode-toggle">
              <button
                className={`toggle-btn ${viewMode === 'preview' ? 'active' : ''}`}
                onClick={() => setViewMode('preview')}
                type="button"
                title="Xem văn bản hiển thị (Markdown Preview)"
              >
                <Eye size={13} />
                <span>Xem trước</span>
              </button>
              <button
                className={`toggle-btn ${viewMode === 'code' ? 'active' : ''}`}
                onClick={() => setViewMode('code')}
                type="button"
                title="Xem mã nguồn Markdown thô"
              >
                <Code2 size={13} />
                <span>Mã nguồn</span>
              </button>
            </div>
          )}

          {/* Copy Button */}
          <button
            className="code-copy-btn"
            onClick={handleCopy}
            type="button"
            title="Sao chép toàn bộ nội dung"
          >
            {copied ? (
              <>
                <Check size={13} color="#4ade80" />
                <span style={{ color: '#4ade80' }}>Đã chép</span>
              </>
            ) : (
              <>
                <Copy size={13} />
                <span>Sao chép</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 2. Content Body */}
      <div className="code-content-wrapper">
        {loading ? (
          <div className="code-loading-box">
            <div className="spinner-border" />
            <p style={{ marginTop: 12, color: '#94a3b8', fontSize: '0.82rem' }}>
              Đang tải nội dung tệp...
            </p>
          </div>
        ) : error ? (
          <div className="code-error-box">
            <AlertCircle size={32} color="#f87171" />
            <p style={{ color: '#f87171', marginTop: 12, fontWeight: 600 }}>{error}</p>
          </div>
        ) : isMarkdown && viewMode === 'preview' ? (
          <div className="markdown-preview-pane">
            <div className="markdown-paper">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
            </div>
          </div>
        ) : (
          <div className="code-syntax-pane">
            <SyntaxHighlighter
              language={language}
              style={vscDarkPlus}
              showLineNumbers={true}
              wrapLongLines={false}
              customStyle={{
                margin: 0,
                padding: '16px 20px',
                fontSize: '13px',
                fontFamily: 'Consolas, "Fira Code", monospace',
                backgroundColor: '#1e1e1e',
                lineHeight: 1.6,
                minHeight: '100%'
              }}
              lineNumberStyle={{
                minWidth: '2.5em',
                paddingRight: '1.2em',
                color: '#6e7681',
                textAlign: 'right',
                userSelect: 'none'
              }}
            >
              {content || ' '}
            </SyntaxHighlighter>
          </div>
        )}
      </div>
    </div>
  )
}
