import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { ipc } from '../lib/ipc'
import type {
  ChatSession,
  ChatMessage,
  ChatMode,
  SourceRef,
  ChatEvent,
  AnswerDepth,
  SearchScope
} from '@shared/types'
import { useWorkspaceStore } from './workspaceStore'
import { makeThumb } from '../lib/crop'

interface ChatState {
  sessions: ChatSession[]
  activeSessionId: string | null
  messages: ChatMessage[]
  isStreaming: boolean
  streamRequestId: string | null
  streamMode: ChatMode | null
  streamStatus: string | null
  streamText: string
  streamSources: SourceRef[]
  mode: 'rag' | 'socratic' | 'visual'
  depth: AnswerDepth
  scope: SearchScope

  loadSessions: (workspaceId: string) => Promise<void>
  newSession: (workspaceId: string) => Promise<void>
  selectSession: (sessionId: string) => Promise<void>
  deleteSession: (sessionId: string) => Promise<void>
  setMode: (mode: 'rag' | 'socratic' | 'visual') => void
  setDepth: (depth: AnswerDepth) => void
  setScope: (scope: SearchScope) => void
  send: (text: string, reveal?: boolean) => Promise<void>
  sendSnapshot: (
    dataUrl: string,
    action: 'explain' | 'latex' | 'quiz' | 'custom',
    question?: string
  ) => Promise<void>
  cancel: () => Promise<void>
  handleEvent: (event: ChatEvent) => void
}

let tokenBuffer = ''
let flushTimer: NodeJS.Timeout | null = null

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      sessions: [],
      activeSessionId: null,
      messages: [],
      isStreaming: false,
      streamRequestId: null,
      streamMode: null,
      streamStatus: null,
      streamText: '',
      streamSources: [],
      mode: 'rag',
      depth: 'detailed',
      scope: 'workspace',

      loadSessions: async (workspaceId: string) => {
        try {
          const list = await ipc('chat:listSessions', { workspaceId })
          set({ sessions: list })
          if (list.length > 0 && !get().activeSessionId) {
            await get().selectSession(list[0].id)
          } else if (list.length === 0) {
            set({ activeSessionId: null, messages: [] })
          }
        } catch (err) {
          console.error('Failed to load chat sessions:', err)
        }
      },

      newSession: async (workspaceId: string) => {
        try {
          const session = await ipc('chat:createSession', { workspaceId })
          set((state) => ({
            sessions: [session, ...state.sessions],
            activeSessionId: session.id,
            messages: [],
            isStreaming: false,
            streamRequestId: null,
            streamText: '',
            streamSources: []
          }))
        } catch (err) {
          console.error('Failed to create chat session:', err)
        }
      },

      selectSession: async (sessionId: string) => {
        set({ activeSessionId: sessionId })
        try {
          const msgs = await ipc('chat:getMessages', { sessionId })
          set({
            messages: msgs,
            isStreaming: false,
            streamRequestId: null,
            streamText: '',
            streamSources: []
          })
        } catch (err) {
          console.error('Failed to load messages for session:', err)
        }
      },

      deleteSession: async (sessionId: string) => {
        try {
          await ipc('chat:deleteSession', { sessionId })
          const remaining = get().sessions.filter((s) => s.id !== sessionId)
          set({ sessions: remaining })
          if (get().activeSessionId === sessionId) {
            if (remaining.length > 0) {
              await get().selectSession(remaining[0].id)
            } else {
              set({ activeSessionId: null, messages: [] })
            }
          }
        } catch (err) {
          console.error('Failed to delete chat session:', err)
        }
      },

      setMode: (mode) => set({ mode }),

      setDepth: (depth) => set({ depth }),

      setScope: (scope) => set({ scope }),

      send: async (text: string, reveal = false) => {
        const { activeSessionId, mode, depth } = get()
        const workspace = useWorkspaceStore.getState().workspace
        if (!workspace) return

        let currentSessionId = activeSessionId
        if (!currentSessionId) {
          const session = await ipc('chat:createSession', { workspaceId: workspace.id })
          set((state) => ({
            sessions: [session, ...state.sessions],
            activeSessionId: session.id
          }))
          currentSessionId = session.id
        }

        const tempUserMsg: ChatMessage = {
          id: `temp-${Date.now()}`,
          sessionId: currentSessionId,
          role: 'user',
          content: text,
          sources: [],
          mode,
          imageThumb: null,
          createdAt: Date.now()
        }

        set((state) => ({
          messages: [...state.messages, tempUserMsg],
          isStreaming: true,
          streamStatus: null,
          streamText: '',
          streamSources: []
        }))

        tokenBuffer = ''

        try {
          const wsState = useWorkspaceStore.getState()
          let activeContext:
            | {
                fileId?: string
                fileName?: string
                page?: number
                lessonId?: string
                lessonTitle?: string
              }
            | undefined
          if (wsState.activeFileId) {
            if (wsState.activeFileId.startsWith('lesson:')) {
              const lessonId = wsState.activeFileId.slice('lesson:'.length)
              activeContext = {
                lessonId,
                lessonTitle: wsState.lessonTitles[lessonId]
              }
            } else {
              const activeFile = wsState.files.find((f) => f.id === wsState.activeFileId)
              if (activeFile) {
                activeContext = {
                  fileId: activeFile.id,
                  fileName: activeFile.name,
                  page: wsState.filePages[activeFile.id]
                }
              }
            }
          }

          const effectiveScope: SearchScope = activeContext?.fileId ? get().scope : 'workspace'
          const { requestId } = await ipc('chat:send', {
            sessionId: currentSessionId,
            text,
            mode,
            depth,
            scope: effectiveScope,
            reveal,
            activeContext
          })
          set({ streamRequestId: requestId, streamMode: mode })
        } catch (err) {
          set({ isStreaming: false, streamRequestId: null, streamMode: null, streamStatus: null })
          throw err
        }
      },

      sendSnapshot: async (
        dataUrl: string,
        action: 'explain' | 'latex' | 'quiz' | 'custom',
        question?: string
      ) => {
        const { activeSessionId } = get()
        const { workspace } = useWorkspaceStore.getState()
        if (!workspace) throw new Error('Chưa mở workspace')

        let currentSessionId = activeSessionId
        if (!currentSessionId) {
          const session = await ipc('chat:createSession', { workspaceId: workspace.id })
          set((state) => ({
            sessions: [session, ...state.sessions],
            activeSessionId: session.id
          }))
          currentSessionId = session.id
        }

        let thumb: string | undefined
        try {
          thumb = await makeThumb(dataUrl)
        } catch {
          // Bỏ qua lỗi thumbnail nếu canvas lỗi
        }

        let userContent = ''
        if (action === 'explain') userContent = '📷 Giải thích vùng đã chọn'
        else if (action === 'latex') userContent = '📷 Trích LaTeX'
        else if (action === 'quiz') userContent = '📷 Tạo câu hỏi'
        else userContent = question?.trim() || '📷 Hỏi về vùng đã chọn'

        const tempUserMsg: ChatMessage = {
          id: `temp-${Date.now()}`,
          sessionId: currentSessionId,
          role: 'user',
          content: userContent,
          sources: [],
          mode: 'snapshot',
          imageThumb: thumb ?? null,
          createdAt: Date.now()
        }

        set((state) => ({
          messages: [...state.messages, tempUserMsg],
          isStreaming: true,
          streamStatus: null,
          streamText: '',
          streamSources: []
        }))

        tokenBuffer = ''

        try {
          const { requestId } = await ipc('snapshot:ask', {
            sessionId: currentSessionId,
            imageBase64: dataUrl,
            action,
            question,
            thumbBase64: thumb
          })
          set({ streamRequestId: requestId, streamMode: 'snapshot' })
        } catch (err) {
          set({ isStreaming: false, streamRequestId: null, streamMode: null })
          throw err
        }
      },

      cancel: async () => {
        const { streamRequestId } = get()
        if (!streamRequestId) return
        try {
          await ipc('chat:cancel', { requestId: streamRequestId })
        } catch (err) {
          console.error('Failed to cancel chat stream:', err)
        }
      },

      handleEvent: (event: ChatEvent) => {
        const { streamRequestId, streamMode, messages, activeSessionId, mode, streamSources } =
          get()
        if (event.requestId !== streamRequestId) return
        const resolvedMode: ChatMode = streamMode ?? mode

        if (event.type === 'status') {
          set({ streamStatus: event.text })
        } else if (event.type === 'sources') {
          set({ streamSources: event.sources })
        } else if (event.type === 'token') {
          if (get().streamStatus !== null) {
            set({ streamStatus: null })
          }
          tokenBuffer += event.text
          if (!flushTimer) {
            flushTimer = setTimeout(() => {
              set((state) => ({ streamText: state.streamText + tokenBuffer }))
              tokenBuffer = ''
              flushTimer = null
            }, 50)
          }
        } else if (event.type === 'done') {
          if (flushTimer) {
            clearTimeout(flushTimer)
            flushTimer = null
          }
          const fullText = get().streamText + tokenBuffer
          tokenBuffer = ''

          const assistantMsg: ChatMessage = {
            id: event.messageId,
            sessionId: activeSessionId || '',
            role: 'assistant',
            content: event.finalText || fullText,
            sources: streamSources,
            mode: resolvedMode,
            imageThumb: null,
            createdAt: Date.now()
          }

          set({
            messages: [...messages, assistantMsg],
            isStreaming: false,
            streamRequestId: null,
            streamMode: null,
            streamStatus: null,
            streamText: '',
            streamSources: []
          })

          // Cập nhật lại danh sách phiên để đồng bộ tiêu đề và ngày cập nhật
          const workspace = useWorkspaceStore.getState().workspace
          if (workspace) {
            void get().loadSessions(workspace.id)
          }
        } else if (event.type === 'error') {
          if (flushTimer) {
            clearTimeout(flushTimer)
            flushTimer = null
          }
          tokenBuffer = ''
          const errorMsg: ChatMessage = {
            id: `err-${Date.now()}`,
            sessionId: activeSessionId || '',
            role: 'assistant',
            content: `⚠️ **Lỗi:** ${event.error.message || 'Không nhận được phản hồi từ mô hình AI.'}`,
            sources: [],
            mode: resolvedMode,
            imageThumb: null,
            createdAt: Date.now()
          }
          set({
            messages: [...messages, errorMsg],
            isStreaming: false,
            streamRequestId: null,
            streamMode: null,
            streamStatus: null,
            streamText: '',
            streamSources: []
          })
        }
      }
    }),
    {
      name: 'noesis-chat-mode',
      version: 4,
      migrate: (persisted: unknown, version: number) => {
        const p = (persisted ?? {}) as Partial<{
          mode: 'rag' | 'socratic' | 'visual'
          depth: AnswerDepth
          scope: SearchScope
        }>
        return {
          mode: version < 3 ? ('rag' as const) : (p.mode ?? ('rag' as const)),
          depth: p.depth ?? ('detailed' as const),
          scope: p.scope ?? ('workspace' as const)
        }
      },
      partialize: (state) => ({ mode: state.mode, depth: state.depth, scope: state.scope })
    }
  )
)
