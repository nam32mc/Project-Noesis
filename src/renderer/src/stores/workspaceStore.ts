import { create } from 'zustand'
import { ipc } from '../lib/ipc'
import type { Workspace, FileEntry, IndexProgress } from '@shared/types'

interface WorkspaceState {
  workspace: Workspace | null
  files: FileEntry[]
  openTabs: { fileId: string }[]
  activeFileId: string | null
  pendingJump: unknown | null
  isLoading: boolean
  indexProgress: IndexProgress | null
  isIndexing: boolean
  openFolder: () => Promise<void>
  reload: () => Promise<void>
  openFile: (fileId: string) => void
  closeTab: (fileId: string) => void
  setActive: (fileId: string) => void
  setPendingJump: (jump: unknown | null) => void
  loadInitial: () => Promise<void>
  startIndexing: (force?: boolean) => Promise<void>
  cancelIndexing: () => Promise<void>
  setIndexProgress: (progress: IndexProgress | null) => void
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  workspace: null,
  files: [],
  openTabs: [],
  activeFileId: null,
  pendingJump: null,
  isLoading: false,
  indexProgress: null,
  isIndexing: false,

  openFolder: async () => {
    set({ isLoading: true })
    try {
      const res = await ipc('workspace:open', undefined)
      if (res) {
        set({
          workspace: res.workspace,
          files: res.files,
          openTabs: [],
          activeFileId: null,
          isLoading: false
        })
      } else {
        set({ isLoading: false })
      }
    } catch (err) {
      console.error('Failed to open workspace folder:', err)
      set({ isLoading: false })
    }
  },

  reload: async () => {
    const { workspace } = get()
    if (!workspace) return
    set({ isLoading: true })
    try {
      const res = await ipc('workspace:load', { workspaceId: workspace.id })
      set({
        workspace: res.workspace,
        files: res.files,
        isLoading: false
      })
    } catch (err) {
      console.error('Failed to reload workspace:', err)
      set({ isLoading: false })
    }
  },

  openFile: (fileId: string) => {
    const { openTabs } = get()
    const exists = openTabs.some((t) => t.fileId === fileId)
    const newTabs = exists ? openTabs : [...openTabs, { fileId }]
    set({
      openTabs: newTabs,
      activeFileId: fileId
    })
  },

  closeTab: (fileId: string) => {
    const { openTabs, activeFileId } = get()
    const idx = openTabs.findIndex((t) => t.fileId === fileId)
    if (idx === -1) return

    const newTabs = openTabs.filter((t) => t.fileId !== fileId)
    let nextActive = activeFileId

    if (activeFileId === fileId) {
      if (newTabs.length > 0) {
        const nextIdx = Math.min(idx, newTabs.length - 1)
        nextActive = newTabs[nextIdx].fileId
      } else {
        nextActive = null
      }
    }

    set({
      openTabs: newTabs,
      activeFileId: nextActive
    })
  },

  setActive: (fileId: string) => {
    set({ activeFileId: fileId })
  },

  setPendingJump: (pendingJump: unknown | null) => {
    set({ pendingJump })
  },

  loadInitial: async () => {
    try {
      const list = await ipc('workspace:list', undefined)
      if (list.length > 0) {
        // Mở workspace mới nhất
        const latest = list[0]
        const res = await ipc('workspace:load', { workspaceId: latest.id })
        set({
          workspace: res.workspace,
          files: res.files
        })
      }
    } catch (err) {
      console.error('Failed to load initial workspace:', err)
    }
  },

  startIndexing: async (force = false) => {
    const { workspace } = get()
    if (!workspace) return
    set({ isIndexing: true })
    try {
      await ipc('index:start', { workspaceId: workspace.id, force })
    } catch (err) {
      set({ isIndexing: false })
      throw err
    }
  },

  cancelIndexing: async () => {
    const { workspace } = get()
    if (!workspace) return
    try {
      await ipc('index:cancel', { workspaceId: workspace.id })
    } catch (err) {
      console.error('Failed to cancel indexing:', err)
    }
  },

  setIndexProgress: (progress: IndexProgress | null) => {
    const isFinished =
      progress?.phase === 'done' || progress?.phase === 'cancelled' || progress?.phase === 'error'

    set({
      indexProgress: progress,
      isIndexing: progress ? !isFinished : false
    })

    if (isFinished) {
      void get().reload()
    }
  }
}))
