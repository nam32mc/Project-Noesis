import React from 'react'
import { Message } from '../../types/chat'
import { MarkdownRenderer } from '../common/MarkdownRenderer'

interface ChatMessageProps {
  msg: Message
  onCitationClick: (citation: any) => void
}

export const ChatMessage: React.FC<ChatMessageProps> = ({ msg, onCitationClick }) => {
  const isAi = msg.role === 'ai'

  return (
    <div className={`chat-msg ${isAi ? 'ai' : 'user'}`}>
      {isAi && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
          <span style={{ fontWeight: 600, color: 'var(--accent-purple)', fontSize: '0.78rem' }}>
            Noesis
          </span>
        </div>
      )}
      
      <div className="chat-msg-content">
        <MarkdownRenderer content={msg.content} />
      </div>

      {isAi && msg.citations_json && (
        <div className="citations-list" style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {JSON.parse(msg.citations_json).map((cit: any, idx: number) => (
            <button
              key={cit.id || idx}
              className="citation-chip"
              onClick={() => onCitationClick(cit)}
              style={{
                fontSize: '0.7rem',
                backgroundColor: 'rgba(139, 92, 246, 0.15)',
                color: '#c4b5fd',
                border: '1px solid rgba(139, 92, 246, 0.3)',
                borderRadius: '4px',
                padding: '2px 6px',
                cursor: 'pointer'
              }}
            >
              Nguồn {idx + 1} (Trang {cit.page_num})
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
