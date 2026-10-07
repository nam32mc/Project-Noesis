import React, { KeyboardEvent } from 'react'
import { Send, X, Camera } from 'lucide-react'

interface ChatInputProps {
  inputText: string
  setInputText: (text: string) => void
  onSend: () => void
  snapshotImage: string | null
  setSnapshotImage: (img: string | null) => void
  setIsSnapshotActive: (active: boolean) => void
}

export const ChatInput: React.FC<ChatInputProps> = ({
  inputText,
  setInputText,
  onSend,
  snapshotImage,
  setSnapshotImage,
  setIsSnapshotActive
}) => {
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      onSend()
    }
  }

  return (
    <div className="chat-input-area">
      {snapshotImage && (
        <div className="snapshot-preview-bubble">
          <img src={snapshotImage} alt="Snapshot crop" className="snapshot-img-thumbnail" />
          <button className="snapshot-remove-btn" onClick={() => setSnapshotImage(null)}>
            <X size={12} color="#fff" />
          </button>
        </div>
      )}

      <div className="chat-input-container">
        <button
          className="chat-action-btn"
          title="Kéo thả vùng PDF (Snippet Tool) - [Chưa khả dụng]"
          onClick={() => setIsSnapshotActive(true)}
        >
          <Camera size={16} />
        </button>

        <textarea
          className="chat-textarea"
          placeholder="Hỏi về tài liệu (VD: Tóm tắt trang 5...)"
          rows={1}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={handleKeyDown}
        />

        <button
          className={`chat-send-btn ${inputText.trim() || snapshotImage ? 'active' : ''}`}
          onClick={onSend}
        >
          <Send size={15} />
        </button>
      </div>
      <div style={{ textAlign: 'center', marginTop: 8, fontSize: '0.65rem', color: '#64748b' }}>
        Noesis có thể trả lời sai. Hãy tự kiểm chứng kết quả.
      </div>
    </div>
  )
}
