import React, { useState, useMemo } from 'react'
import { Bot, Copy, Check, Eye } from 'lucide-react'
import type { ChatMessage as ChatMessageType, SourceRef } from '@shared/types'
import { MarkdownView } from './MarkdownView'
import { useChatStore } from '../../stores/chatStore'
import { useWorkspaceStore } from '../../stores/workspaceStore'

interface ChatMessageProps {
  message: ChatMessageType
  isLast?: boolean
}

export const ChatMessage: React.FC<ChatMessageProps> = ({ message }) => {
  const [copied, setCopied] = useState(false)
  const isStreaming = useChatStore((s) => s.isStreaming)
  const send = useChatStore((s) => s.send)
  const jumpToSource = useWorkspaceStore((s) => s.jumpToSource)

  const isUser = message.role === 'user'

  // Xác định các nguồn được trích theo thứ tự xuất hiện trong nội dung
  const citedCodes = useMemo(() => {
    if (!message.sources || message.sources.length === 0) return []
    const matches = Array.from(message.content.matchAll(/\[(C\d+)\]/g))
    const codes: string[] = []
    for (const m of matches) {
      const code = m[1]
      if (!codes.includes(code)) {
        codes.push(code)
      }
    }
    return codes
  }, [message.content, message.sources])

  const citedSources = useMemo(() => {
    if (!message.sources) return []
    if (citedCodes.length === 0) return []
    const map = new Map(message.sources.map((s) => [s.ref, s]))
    return citedCodes.map((code) => map.get(code)).filter((s): s is SourceRef => Boolean(s))
  }, [message.sources, citedCodes])

  const displaySources = citedSources.length > 0 ? citedSources : message.sources || []
  const sourcesLabel = citedSources.length > 0 ? 'Nguồn:' : 'Nguồn tham khảo:'

  const handleCopy = (): void => {
    void navigator.clipboard.writeText(message.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (isUser) {
    return (
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          margin: '8px 0',
          padding: '0 12px'
        }}
      >
        <div
          style={{
            maxWidth: '85%',
            background: 'var(--accent)',
            color: '#ffffff',
            borderRadius: '12px 12px 2px 12px',
            padding: '8px 14px',
            fontSize: '13px',
            lineHeight: '1.5',
            userSelect: 'text',
            wordBreak: 'break-word',
            boxShadow: '0 1px 4px rgba(0, 0, 0, 0.2)'
          }}
        >
          {message.content}
        </div>
      </div>
    )
  }

  return (
    <div
      style={{
        display: 'flex',
        gap: '10px',
        margin: '12px 0',
        padding: '0 12px',
        alignItems: 'flex-start'
      }}
    >
      <div
        style={{
          width: '26px',
          height: '26px',
          borderRadius: '50%',
          background: 'var(--bg-active)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--accent)',
          flexShrink: 0,
          marginTop: '2px'
        }}
      >
        <Bot size={15} />
      </div>

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: '2px 12px 12px 12px',
            padding: '12px 16px',
            boxShadow: '0 1px 4px rgba(0, 0, 0, 0.2)'
          }}
        >
          <MarkdownView content={message.content} sources={message.sources} />

          {/* Trích dẫn tài liệu (Sources) */}
          {displaySources.length > 0 && (
            <div
              style={{
                marginTop: '12px',
                paddingTop: '8px',
                borderTop: '1px solid var(--border)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <span
                style={{
                  fontSize: '11px',
                  color: 'var(--text-muted)',
                  alignSelf: 'center',
                  marginRight: '2px'
                }}
              >
                {sourcesLabel}
              </span>
              {displaySources.map((src) => {
                const num = src.ref.replace(/^C/, '')
                return (
                  <button
                    key={src.ref}
                    type="button"
                    title={`${src.fileName} (${src.label}):\n"${src.snippet}"`}
                    onClick={() => jumpToSource(src)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      background: 'var(--bg-hover)',
                      border: '1px solid var(--border)',
                      borderRadius: '12px',
                      padding: '2px 8px',
                      fontSize: '11px',
                      color: 'var(--accent)',
                      cursor: 'pointer',
                      transition: 'all 0.1s ease',
                      maxWidth: '100%'
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = 'var(--accent)'
                      e.currentTarget.style.background = 'var(--bg-active)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = 'var(--border)'
                      e.currentTarget.style.background = 'var(--bg-hover)'
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>{num}</span>
                    <span style={{ opacity: 0.5 }}>·</span>
                    <span
                      style={{
                        maxWidth: '120px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {src.fileName}
                    </span>
                    <span style={{ opacity: 0.5 }}>·</span>
                    <span>{src.label}</span>
                  </button>
                )
              })}
            </div>
          )}

          {/* Nút xem đáp án đầy đủ khi ở chế độ Socratic */}
          {message.mode === 'socratic' && !isStreaming && (
            <div style={{ marginTop: '10px' }}>
              <button
                type="button"
                onClick={() => void send('Hãy cho tôi xem đáp án và giải thích đầy đủ.', true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  background: 'transparent',
                  border: '1px dashed var(--accent)',
                  borderRadius: 'var(--radius)',
                  color: 'var(--accent)',
                  padding: '4px 10px',
                  fontSize: '11px',
                  cursor: 'pointer'
                }}
              >
                <Eye size={12} />
                <span>Xem đáp án đầy đủ</span>
              </button>
            </div>
          )}
        </div>

        {/* Action bar nhỏ dưới tin nhắn */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingLeft: '4px' }}>
          <button
            type="button"
            title="Sao chép câu trả lời"
            onClick={handleCopy}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              fontSize: '11px',
              cursor: 'pointer',
              padding: '2px 4px'
            }}
          >
            {copied ? <Check size={12} style={{ color: 'var(--success)' }} /> : <Copy size={12} />}
            <span>{copied ? 'Đã sao chép' : 'Sao chép'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
