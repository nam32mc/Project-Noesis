/**
 * ===================================================================================
 * USE CHAT HOOK (src/hooks/useChat.ts)
 * ===================================================================================
 * Vai trò:
 *  - Quản lý logic gửi tin nhắn từ giao diện người dùng.
 *  - Đăng ký listener nhận luồng stream từng token từ Main Process.
 *  - Tự động tạo session mới nếu chưa có session active.
 *  - Cập nhật state hiển thị tin nhắn ngay lập tức (optimistic UI update).
 *
 * BUG FIX (v1.1):
 *  - Dùng ref guard để chỉ đăng ký stream listeners 1 lần duy nhất.
 *  - Truyền isSocratic vào ragQuery IPC để Socratic Mode thực sự hoạt động.
 *  - Thêm clearChat() để reset toàn bộ phiên chat.
 * ===================================================================================
 */

import { useState, useCallback, useEffect, useRef } from 'react'
import { useChatStore } from '../store/chatStore'
import { Message } from '../types'

export function useChat() {
  const { messages, addMessage, currentSessionId, setMessages } = useChatStore()
  const [isStreaming, setIsStreaming] = useState(false)
  const [streamText, setStreamText] = useState('')
  // Guard ref: chỉ đăng ký listener 1 lần để tránh duplicate events khi component re-render
  const listenersRegistered = useRef(false)

  useEffect(() => {
    if (listenersRegistered.current) return
    listenersRegistered.current = true

    window.electronAPI.onStreamStart(() => {
      setIsStreaming(true)
      setStreamText('')
    })

    window.electronAPI.onStreamChunk((chunk: string) => {
      setStreamText((prev) => prev + chunk)
    })

    window.electronAPI.onStreamEnd(() => {
      setIsStreaming(false)
    })
  }, [])

  const sendMessage = useCallback(
    async (workspaceId: string, query: string, sessionId?: string) => {
      // Lấy isSocratic từ store tại thời điểm gửi (không dùng closure cũ)
      const isSocraticNow = useChatStore.getState().isSocratic
      let activeSessionId = sessionId || currentSessionId

      if (!activeSessionId) {
        const session = await window.electronAPI.createChatSession(
          workspaceId,
          'New Chat',
          isSocraticNow ? 'socratic' : 'rag'
        )
        activeSessionId = session.id
        useChatStore.getState().setCurrentSessionId(session.id)
      }

      // Optimistic UI: hiện tin nhắn của user ngay lập tức
      const userMsg: Message = {
        id: Date.now().toString(),
        session_id: activeSessionId as string,
        role: 'user',
        content: query,
        timestamp: Date.now()
      }
      addMessage(userMsg)

      try {
        // FIX: Truyền isSocraticNow để backend dùng đúng system prompt
        const answer = await window.electronAPI.ragQuery(
          query,
          activeSessionId as string,
          workspaceId,
          isSocraticNow
        )

        const aiMsg: Message = {
          id: (Date.now() + 1).toString(),
          session_id: activeSessionId as string,
          role: 'ai',
          content: answer,
          timestamp: Date.now()
        }
        addMessage(aiMsg)
        setStreamText('')
      } catch (error: any) {
        console.error('[useChat] Error sending message:', error)
        setIsStreaming(false)
        setStreamText('')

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
    [currentSessionId, addMessage]
  )

  const loadSession = useCallback(
    async (sessionId: string) => {
      const history = await window.electronAPI.getChatMessages(sessionId)
      setMessages(history)
      useChatStore.getState().setCurrentSessionId(sessionId)
    },
    [setMessages]
  )

  const clearChat = useCallback(() => {
    useChatStore.getState().clearMessages()
    useChatStore.getState().setCurrentSessionId(null)
    setStreamText('')
    setIsStreaming(false)
  }, [])

  return {
    messages,
    sendMessage,
    isStreaming,
    streamText,
    loadSession,
    clearChat
  }
}
