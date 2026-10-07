/**
 * ===================================================================================
 * CHAT & RAG UI PANEL (src/components/chat/ChatPanel.tsx)
 * ===================================================================================
 * Vai trò:
 *  - Giao diện khung chat hỏi đáp với tài liệu học tập (RAG Assistant).
 *  - Chứa toggle chuyển đổi giữa chế độ RAG chuẩn và Socratic Mode (gia sư gợi mở).
 *  - Gọi hook `useChat` để gửi câu hỏi qua IPC tới Electron Main Process.
 *  - Hiển thị danh sách tin nhắn, trạng thái streaming câu trả lời, và các thẻ trích dẫn nguồn.
 *  - Khi click vào trích dẫn [Nguồn X, Trang Y], hỗ trợ cuộn và highlight tài liệu bên DocumentViewer.
 * ===================================================================================
 */

import React, { useState, useRef, useEffect } from 'react'
import { Trash2 } from 'lucide-react'
import { useChatStore } from '../../store/chatStore'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { useChat } from '../../hooks/useChat'
import { ChatMessage } from './ChatMessage'
import { ChatInput } from './ChatInput'
import { QuickChips } from './QuickChips'

export const ChatPanel: React.FC = () => {
  const isSocratic = useChatStore((state) => state.isSocratic)
  const toggleSocratic = useChatStore((state) => state.toggleSocratic)
  const snapshotImage = useWorkspaceStore((state) => state.snapshotImage)
  const setSnapshotImage = useWorkspaceStore((state) => state.setSnapshotImage)
  const setIsSnapshotActive = useWorkspaceStore((state) => state.setIsSnapshotActive)
  const currentWorkspace = useWorkspaceStore((state) => state.currentWorkspace)
  const [inputText, setInputText] = useState<string>('')
  
  const { messages, sendMessage, isStreaming, streamText } = useChat()
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, streamText])

  const handleSend = () => {
    if (!inputText.trim() || !currentWorkspace) return
    sendMessage(currentWorkspace.id, inputText)
    setInputText('')
    setSnapshotImage(null)
  }

  const handleCitationClick = (citation: any): void => {
    // Flash the citation box on the viewer
    // Note: the viewer should listen to a state or event to scroll
    console.log('Citation clicked', citation)
    const el = document.getElementById('citation-box-demo')
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      el.style.boxShadow = '0 0 25px rgba(245, 158, 11, 0.9)'
      el.style.backgroundColor = '#fde047'
      setTimeout(() => {
        el.style.boxShadow = ''
        el.style.backgroundColor = ''
      }, 1500)
    }
  }

  return (
    <div className="vsc-chat-panel">
      {/* 1. Header with Socratic Mode Switch */}
      <div className="chat-top-header">
        <div className="chat-assistant-info">
          <div className="ai-avatar-circle">Ν</div>
          <div>
            <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--vsc-text-bright)' }}>
              Noesis Assistant
            </div>
            <div style={{ fontSize: '0.68rem', color: 'var(--vsc-text-muted)' }}>
              AI Tutor · RAG Powered
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            className={`socratic-pill-btn ${isSocratic ? 'active' : ''}`}
            onClick={toggleSocratic}
            title="Socratic Mode: AI gợi mở tư duy"
            type="button"
          >
            <div className="socratic-dot" />
            <span>Socratic: {isSocratic ? 'ON' : 'OFF'}</span>
          </button>

          <button className="sidebar-icon-btn" title="Xóa phiên trò chuyện" type="button">
            <Trash2 size={13} />
          </button>
        </div>
      </div>

      {/* 2. Messages Thread Area */}
      <div className="chat-thread-container" ref={scrollRef}>
        {messages.length === 0 && (
          <div className="chat-msg ai">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <span style={{ fontWeight: 600, color: 'var(--accent-purple)', fontSize: '0.78rem' }}>
                Noesis
              </span>
            </div>
            <p>
              Xin chào! Tôi đã đọc hiểu toàn bộ tài liệu trong workspace. Bạn muốn ôn luyện kiến thức nào hôm nay?
            </p>
            <QuickChips onSelect={(text) => setInputText(text)} />
          </div>
        )}

        {messages.map((msg, idx) => (
          <ChatMessage key={msg.id || idx} msg={msg} onCitationClick={handleCitationClick} />
        ))}

        {isStreaming && (
          <div className="chat-msg ai">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <span style={{ fontWeight: 600, color: 'var(--accent-purple)', fontSize: '0.78rem' }}>
                Noesis
              </span>
              <span className="typing-indicator" />
            </div>
            <div className="chat-msg-content">{streamText}</div>
          </div>
        )}
      </div>

      {/* 3. Input Area */}
      <ChatInput 
        inputText={inputText}
        setInputText={setInputText}
        onSend={handleSend}
        snapshotImage={snapshotImage}
        setSnapshotImage={setSnapshotImage}
        setIsSnapshotActive={setIsSnapshotActive}
      />
    </div>
  )
}
