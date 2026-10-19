import { create } from 'zustand'

export type ActivityType = 'files' | 'quiz' | 'settings'
export type CenterViewType = 'documents' | 'quiz'

export interface ToastItem {
  id: string
  type: 'info' | 'success' | 'warning' | 'error'
  message: string
}

interface UiState {
  activity: ActivityType
  sidebarVisible: boolean
  centerView: CenterViewType
  toasts: ToastItem[]
  setActivity: (activity: ActivityType) => void
  toggleSidebar: () => void
  setCenterView: (view: CenterViewType) => void
  addToast: (type: ToastItem['type'], message: string) => void
  removeToast: (id: string) => void
}

export const useUiStore = create<UiState>((set) => ({
  activity: 'files',
  sidebarVisible: true,
  centerView: 'documents',
  toasts: [],
  setActivity: (activity) =>
    set((state) => ({
      activity,
      sidebarVisible: state.activity === activity ? !state.sidebarVisible : true
    })),
  toggleSidebar: () => set((state) => ({ sidebarVisible: !state.sidebarVisible })),
  setCenterView: (centerView) => set({ centerView }),
  addToast: (type, message) => {
    const id = Math.random().toString(36).slice(2, 9)
    set((state) => ({ toasts: [...state.toasts, { id, type, message }] }))
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }))
    }, 4500)
  },
  removeToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }))
}))
