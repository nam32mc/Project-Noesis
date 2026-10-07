/**
 * ===================================================================================
 * WORKSPACE GLOBAL STATE (Zustand) (src/store/workspaceStore.ts)
 * ===================================================================================
 * Vai trò:
 *  - Quản lý toàn bộ trạng thái không gian làm việc của Noesis ở phía React:
 *      + Thư mục đang mở (currentWorkspace) và cây thư mục (fileTree).
 *      + Danh sách các tab tài liệu đang mở (openTabs) và tab đang xem (activeFile).
 *      + Trạng thái Document Viewer: trang hiện tại, tổng số trang, zoom, snapshot crop.
 *      + Trạng thái Indexing tài liệu (isIndexing, totalChunks).
 * ===================================================================================
 */

import { create } from 'zustand'
import { Workspace, IndexedFile, FileNode } from '../types'

interface WorkspaceState {
  currentWorkspace: Workspace | null
  files: IndexedFile[]
  fileTree: FileNode | null
  openTabs: IndexedFile[]
  activeFile: IndexedFile | null
  activeSidebarTab: 'explorer' | 'chat_history' | 'quiz' | 'ragas'
  isIndexing: boolean
  totalChunks: number

  // Document Viewer Navigation State
  currentPage: number
  totalPages: number
  zoomLevel: number
  isSnapshotActive: boolean
  snapshotImage: string | null

  // Actions
  setCurrentWorkspace: (ws: Workspace | null) => void
  setFiles: (files: IndexedFile[]) => void
  setFileTree: (tree: FileNode | null) => void
  setWorkspaceData: (ws: Workspace, files: IndexedFile[], tree: FileNode | null) => void
  openFile: (file: IndexedFile) => void
  closeTab: (fileId: string) => void
  setActiveFile: (file: IndexedFile | null) => void
  setActiveSidebarTab: (tab: 'explorer' | 'chat_history' | 'quiz' | 'ragas') => void
  setIsIndexing: (indexing: boolean) => void
  setTotalChunks: (count: number) => void

  setCurrentPage: (page: number) => void
  setTotalPages: (total: number) => void
  setZoomLevel: (zoom: number) => void
  setIsSnapshotActive: (active: boolean) => void
  setSnapshotImage: (img: string | null) => void
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  currentWorkspace: null,
  files: [],
  fileTree: null,
  openTabs: [],
  activeFile: null,
  activeSidebarTab: 'explorer',
  isIndexing: false,
  totalChunks: 0,

  currentPage: 1,
  totalPages: 1,
  zoomLevel: 100,
  isSnapshotActive: false,
  snapshotImage: null,

  setCurrentWorkspace: (ws) => set({ currentWorkspace: ws }),
  setFiles: (files) => set({ files }),
  setFileTree: (tree) => set({ fileTree: tree }),
  setWorkspaceData: (ws, files, tree) =>
    set({
      currentWorkspace: ws,
      files,
      fileTree: tree,
      openTabs: [],
      activeFile: null,
      currentPage: 1,
      totalPages: 1,
      isSnapshotActive: false,
      snapshotImage: null
    }),

  openFile: (file) => {
    const { openTabs } = get()
    const exists = openTabs.some((t) => t.id === file.id || t.file_path === file.file_path)
    const newTabs = exists ? openTabs : [...openTabs, file]

    set({
      openTabs: newTabs,
      activeFile: file,
      currentPage: 1,
      totalPages: file.total_pages || 1,
      isSnapshotActive: false
    })
  },

  closeTab: (fileId) => {
    const { openTabs, activeFile } = get()
    const tabIndex = openTabs.findIndex((t) => t.id === fileId)
    if (tabIndex === -1) return

    const newTabs = openTabs.filter((t) => t.id !== fileId)

    let nextActive: IndexedFile | null = activeFile
    if (activeFile?.id === fileId) {
      if (newTabs.length > 0) {
        const nextIndex = Math.min(tabIndex, newTabs.length - 1)
        nextActive = newTabs[nextIndex]
      } else {
        nextActive = null
      }
    }

    set({
      openTabs: newTabs,
      activeFile: nextActive,
      currentPage: 1,
      totalPages: nextActive?.total_pages || 1
    })
  },

  setActiveFile: (file) =>
    set({
      activeFile: file,
      currentPage: 1,
      totalPages: file?.total_pages || 1,
      isSnapshotActive: false
    }),

  setActiveSidebarTab: (tab) => set({ activeSidebarTab: tab }),
  setIsIndexing: (indexing) => set({ isIndexing: indexing }),
  setTotalChunks: (count) => set({ totalChunks: count }),

  setCurrentPage: (page) => set({ currentPage: Math.max(1, page) }),
  setTotalPages: (total) => set({ totalPages: Math.max(1, total) }),
  setZoomLevel: (zoom) => set({ zoomLevel: Math.max(40, Math.min(250, zoom)) }),
  setIsSnapshotActive: (active) => set({ isSnapshotActive: active }),
  setSnapshotImage: (img) => set({ snapshotImage: img })
}))
