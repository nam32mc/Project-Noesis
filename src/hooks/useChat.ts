/**
 * ===================================================================================
 * USE CHAT HOOK (src/hooks/useChat.ts)
 * ===================================================================================
 * Vai trò:
 *  - Quản lý logic gửi tin nhắn từ giao diện người dùng.
 *  - Đăng ký listener nhận luồng stream từng token (onStreamStart, onStreamChunk, onStreamEnd) từ Main Process.
 *  - Tự động tạo session mới nếu chưa có session active.
 *  - Cập nhật state hiển thị tin nhắn của người dùng ngay lập tức (optimistic UI update).
 * ===================================================================================
 */

import { useState, useCallback, useEffect } from 'react'
import { useChatStore } from '../store/chatStore'
import { Message } from '../types/chat'

export function useChat() {
  const { messages, addMessage, currentSessionId, setMessages, isSocratic } = useChatStore()
  const [isStreaming, setIsStreaming] = useState(false)
  const [streamText, setStreamText] = useState('')

  useEffect(() => {
    // Setup stream listeners
    window.electronAPI.onStreamStart(() => {
      setIsStreaming(true)
      setStreamText('')
    })

    window.electronAPI.onStreamChunk((chunk: string) => {
      setStreamText((prev) => prev + chunk)
    })

    window.electronAPI.onStreamEnd(() => {
      setIsStreaming(false)
      // The main process will return the full string which we will handle in sendMessage
    })
  }, [])

  const sendMessage = useCallback(
    async (workspaceId: string, query: string, sessionId?: string) => {
      let activeSessionId = sessionId || currentSessionId

      if (!activeSessionId) {
        const session = await window.electronAPI.createChatSession(
          workspaceId,
          'New Chat',
          isSocratic ? 'socratic' : 'rag'
        )
        activeSessionId = session.id
        useChatStore.getState().setCurrentSessionId(session.id)
      }

      // Optimistically add user message
      const userMsg: Message = {
        id: Date.now().toString(),
        session_id: activeSessionId as string,
        role: 'user',
        content: query,
        timestamp: Date.now()
      }
      addMessage(userMsg)

      try {
        const answer = await window.electronAPI.ragQuery(query, activeSessionId as string, workspaceId)
        
        // After stream is done, add AI message to store
        // In a more complex setup, we could fetch the exact message from DB
        // or have ragQuery return the full message object including citations.
        const aiMsg: Message = {
          id: (Date.now() + 1).toString(),
          session_id: activeSessionId as string,
          role: 'ai',
          content: answer,
          timestamp: Date.now()
          // citations_json: ... could be parsed from the DB if needed
        }
        addMessage(aiMsg)
        setStreamText('')
      } catch (error: any) {
        console.error('Error sending message:', error)
        setIsStreaming(false)
        setStreamText('')
        
        // Add an error message so the user knows it failed
        const errorMsg: Message = {
          id: (Date.now() + 1).toString(),
          session_id: activeSessionId as string,
          role: 'ai',
          content: `[Lỗi hệ thống: ${error.message || 'Không thể kết nối API'}]`,
          timestamp: Date.now()
        }
        addMessage(errorMsg)
      }
    },
    [currentSessionId, addMessage, isSocratic]
  )

  const loadSession = useCallback(async (sessionId: string) => {
    const history = await window.electronAPI.getChatMessages(sessionId)
    setMessages(history)
    useChatStore.getState().setCurrentSessionId(sessionId)
  }, [setMessages])

  return {
    messages,
    sendMessage,
    isStreaming,
    streamText,
    loadSession
  }
}
