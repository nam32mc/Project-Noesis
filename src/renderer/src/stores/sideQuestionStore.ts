import { create } from 'zustand'
import type {
  PendingQuote,
  SideQuestionAnchor,
  SideQuestionEvent,
  SideQuestionThread
} from '@shared/types'
import { ipc } from '../lib/ipc'

export interface AnchorBoxRect {
  left: number
  top: number
  right: number
  bottom: number
}

export interface SelectionDraft {
  anchor: SideQuestionAnchor
  quoteText: string
  rect: AnchorBoxRect
}

interface SideQuestionState {
  threads: SideQuestionThread[]
  streamingText: Record<string, string>
  errorByThread: Record<string, string>
  pendingQuote: PendingQuote | null
  selectionDraft: SelectionDraft | null
  activePopover: { threadId: string; rect: AnchorBoxRect } | null
  drawerOpen: boolean
  zoomedThreadId: string | null

  loadThreads: (workspaceId: string) => Promise<void>
  createThread: (
    workspaceId: string,
    anchor: SideQuestionAnchor,
    question: string,
    imageBase64?: string
  ) => Promise<SideQuestionThread>
  replyThread: (threadId: string, question: string) => Promise<void>
  deleteThread: (threadId: string) => Promise<void>
  handleEvent: (event: SideQuestionEvent) => void

  setPendingQuote: (quote: PendingQuote) => void
  clearPendingQuote: () => void
  setSelectionDraft: (draft: SelectionDraft | null) => void
  openPopover: (threadId: string, rect: AnchorBoxRect) => void
  closePopover: () => void
  openZoomDrawer: (threadId: string | null) => void
  closeDrawer: () => void
}

export function toAnchorBoxRect(r: {
  left: number
  top: number
  right: number
  bottom: number
}): AnchorBoxRect {
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
}

export const useSideQuestionStore = create<SideQuestionState>((set, get) => ({
  threads: [],
  streamingText: {},
  errorByThread: {},
  pendingQuote: null,
  selectionDraft: null,
  activePopover: null,
  drawerOpen: false,
  zoomedThreadId: null,

  loadThreads: async (workspaceId: string) => {
    try {
      const threads = await ipc('sideq:list', { workspaceId })
      set({ threads })
    } catch (err) {
      console.error('Failed to load side questions:', err)
    }
  },

  createThread: async (workspaceId, anchor, question, imageBase64) => {
    const thread = await ipc('sideq:create', { workspaceId, anchor, question, imageBase64 })
    set((state) => ({
      threads: [thread, ...state.threads],
      streamingText: { ...state.streamingText, [thread.id]: '' },
      errorByThread: { ...state.errorByThread, [thread.id]: '' }
    }))
    return thread
  },

  replyThread: async (threadId, question) => {
    const trimmed = question.trim()
    if (!trimmed) return
    const tempUserMsg = {
      id: `temp-${Date.now()}`,
      threadId,
      role: 'user' as const,
      content: trimmed,
      createdAt: Date.now()
    }
    set((state) => ({
      threads: state.threads.map((t) =>
        t.id === threadId
          ? { ...t, status: 'loading' as const, messages: [...t.messages, tempUserMsg] }
          : t
      ),
      streamingText: { ...state.streamingText, [threadId]: '' },
      errorByThread: { ...state.errorByThread, [threadId]: '' }
    }))
    await ipc('sideq:reply', { threadId, question: trimmed })
  },

  deleteThread: async (threadId) => {
    await ipc('sideq:delete', { threadId })
    set((state) => {
      const nextPopover =
        state.activePopover?.threadId === threadId ? null : state.activePopover
      const nextZoomed = state.zoomedThreadId === threadId ? null : state.zoomedThreadId
      const { [threadId]: _s, ...restStream } = state.streamingText
      const { [threadId]: _e, ...restErr } = state.errorByThread
      void _s
      void _e
      return {
        threads: state.threads.filter((t) => t.id !== threadId),
        activePopover: nextPopover,
        zoomedThreadId: nextZoomed,
        streamingText: restStream,
        errorByThread: restErr
      }
    })
  },

  handleEvent: (event) => {
    if (event.type === 'token') {
      set((state) => ({
        streamingText: {
          ...state.streamingText,
          [event.threadId]: (state.streamingText[event.threadId] || '') + event.text
        }
      }))
      return
    }

    if (event.type === 'done') {
      set((state) => {
        const { [event.threadId]: _s, ...restStream } = state.streamingText
        void _s
        return {
          threads: state.threads.map((t) =>
            t.id === event.threadId
              ? {
                  ...t,
                  status: 'done' as const,
                  updatedAt: event.message.createdAt,
                  messages: [...t.messages, event.message]
                }
              : t
          ),
          streamingText: restStream
        }
      })
      return
    }

    if (event.type === 'error') {
      set((state) => {
        const { [event.threadId]: _s, ...restStream } = state.streamingText
        void _s
        return {
          threads: state.threads.map((t) =>
            t.id === event.threadId ? { ...t, status: 'error' as const } : t
          ),
          errorByThread: {
            ...state.errorByThread,
            [event.threadId]: event.error.message || 'Không thể tạo câu trả lời'
          },
          streamingText: restStream
        }
      })
    }
  },

  setPendingQuote: (quote) => set({ pendingQuote: quote }),
  clearPendingQuote: () => set({ pendingQuote: null }),
  setSelectionDraft: (draft) => set({ selectionDraft: draft }),
  openPopover: (threadId, rect) => {
    const current = get().activePopover
    if (current && current.threadId === threadId) {
      set({ activePopover: null })
      return
    }
    set({ activePopover: { threadId, rect }, selectionDraft: null })
  },
  closePopover: () => set({ activePopover: null }),
  openZoomDrawer: (threadId) =>
    set({
      drawerOpen: true,
      zoomedThreadId: threadId,
      activePopover: null,
      selectionDraft: null
    }),
  closeDrawer: () => set({ drawerOpen: false })
}))
