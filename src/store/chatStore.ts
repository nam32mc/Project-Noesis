/**
 * ===================================================================================
 * CHAT & RAG GLOBAL STATE (Zustand) (src/store/chatStore.ts)
 * ===================================================================================
 * Vai trò:
 *  - Quản lý danh sách tin nhắn chat trong phiên hiện tại (messages).
 *  - Quản lý cờ trạng thái:
 *      + isSocratic: Chế độ gia sư Socratic (AI không giải trực tiếp mà hỏi gợi mở).
 *      + isStreaming: Đang nhận từng token trả về từ LLM (để hiện con trỏ nhấp nháy / vô hiệu hóa nút gửi).
 * ===================================================================================
 */

import { create } from 'zustand'
import { Message } from '../types'

interface ChatState {
  currentSessionId: string | null
  messages: Message[]
  isSocratic: boolean
  isStreaming: boolean

  setCurrentSessionId: (id: string | null) => void
  setMessages: (messages: Message[]) => void
  addMessage: (message: Message) => void
  toggleSocratic: () => void
  setIsStreaming: (streaming: boolean) => void
  clearMessages: () => void
}

export const useChatStore = create<ChatState>((set) => ({
  currentSessionId: null,
  messages: [],
  isSocratic: false,
  isStreaming: false,

  setCurrentSessionId: (id) => set({ currentSessionId: id }),
  setMessages: (messages) => set({ messages }),
  addMessage: (message) => set((state) => ({ messages: [...state.messages, message] })),
  toggleSocratic: () => set((state) => ({ isSocratic: !state.isSocratic })),
  setIsStreaming: (streaming) => set({ isStreaming: streaming }),
  clearMessages: () => set({ messages: [] })
}))
