import { create } from 'zustand'

export type ActivityType = 'files' | 'quiz' | 'settings'
export type CenterViewType = 'documents' | 'quiz'

interface UiState {
  activity: ActivityType
  sidebarVisible: boolean
  centerView: CenterViewType
  setActivity: (activity: ActivityType) => void
  toggleSidebar: () => void
  setCenterView: (view: CenterViewType) => void
}

export const useUiStore = create<UiState>((set) => ({
  activity: 'files',
  sidebarVisible: true,
  centerView: 'documents',
  setActivity: (activity) =>
    set((state) => ({
      activity,
      sidebarVisible: state.activity === activity ? !state.sidebarVisible : true
    })),
  toggleSidebar: () => set((state) => ({ sidebarVisible: !state.sidebarVisible })),
  setCenterView: (centerView) => set({ centerView })
}))
