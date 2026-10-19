/**
 * ===================================================================================
 * ELECTRON PRELOAD SCRIPT (noesis/electron/preload/index.ts)
 * ===================================================================================
 * Vai trò:
 *  - Cầu nối an toàn duy nhất giữa React UI (Renderer Process) và Node.js (Main Process).
 *  - Dùng `contextBridge.exposeInMainWorld` để đóng gói các hàm IPC gửi/nhận message.
 *  - Phía React gọi thông qua đối tượng toàn cục `window.electronAPI.<tên_hàm>()`.
 * 
 * Luồng hoạt động:
 *  React UI -> gọi window.electronAPI.ragQuery() -> ipcRenderer.invoke('rag:query')
 *  -> Main Process (ipc-handlers.ts) nhận lệnh, xử lý backend -> trả về kết quả cho React.
 * ===================================================================================
 */

import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Danh sách các API an toàn được công khai cho Renderer (React)
const api = {
  // 1. Điều khiển cửa sổ (Window Controls)
  minimize: (): Promise<void> => ipcRenderer.invoke('window:minimize'),
  maximize: (): Promise<void> => ipcRenderer.invoke('window:maximize'),
  close: (): Promise<void> => ipcRenderer.invoke('window:close'),
  isMaximized: (): Promise<boolean> => ipcRenderer.invoke('window:isMaximized'),

  // 2. Chọn thư mục và quét Workspace
  openFolder: (): Promise<string | null> => ipcRenderer.invoke('dialog:openFolder'),
  openWorkspaceAndScan: (folderPath?: string): Promise<{ workspace: any; files: any[] } | null> =>
    ipcRenderer.invoke('workspace:openAndScan', folderPath),
  getWorkspaceFiles: (workspaceId: string): Promise<any[]> =>
    ipcRenderer.invoke('workspace:getFiles', workspaceId),
  getAllWorkspaces: (): Promise<any[]> => ipcRenderer.invoke('workspace:getAll'),
  getLastWorkspace: (): Promise<{ workspace: any; files: any[]; tree: any } | null> =>
    ipcRenderer.invoke('workspace:getLast'),

  // Document & Code File Readers
  readFileBuffer: (filePath: string): Promise<Uint8Array> =>
    ipcRenderer.invoke('file:readBuffer', filePath),
  readText: (filePath: string): Promise<string> => ipcRenderer.invoke('file:readText', filePath),
  readDocx: (filePath: string): Promise<{ html: string; messages: string[] }> =>
    ipcRenderer.invoke('file:readDocx', filePath),
  readPptx: (
    filePath: string
  ): Promise<{
    totalSlides: number
    slides: Array<{ slideNumber: number; title: string; paragraphs: string[]; rawText: string }>
  }> => ipcRenderer.invoke('file:readPptx', filePath),
  createFile: (parentPath: string, fileName: string): Promise<string> =>
    ipcRenderer.invoke('file:create', { parentPath, fileName }),
  createFolder: (parentPath: string, folderName: string): Promise<string> =>
    ipcRenderer.invoke('file:createFolder', { parentPath, folderName }),

  // Settings Key-Value Store
  getSetting: (key: string): Promise<string | null> => ipcRenderer.invoke('settings:get', key),
  setSetting: (key: string, value: string): Promise<boolean> =>
    ipcRenderer.invoke('settings:set', { key, value }),
  getAllSettings: (): Promise<Record<string, string>> => ipcRenderer.invoke('settings:getAll'),

  // System Stats
  getSystemStats: (): Promise<{
    dbPath: string
    platform: string
    arch: string
    electronVersion: string
    nodeVersion: string
  }> => ipcRenderer.invoke('system:getStats'),

  // Indexing
  indexFile: (fileId: string): Promise<boolean> => ipcRenderer.invoke('indexer:start', fileId),

  // Chat & RAG
  createChatSession: (workspaceId: string, title: string, mode: string): Promise<any> =>
    ipcRenderer.invoke('chat:createSession', { workspaceId, title, mode }),
  getChatSessions: (workspaceId: string): Promise<any[]> =>
    ipcRenderer.invoke('chat:getSessions', workspaceId),
  getChatMessages: (sessionId: string): Promise<any[]> =>
    ipcRenderer.invoke('chat:getMessages', sessionId),
  ragQuery: (query: string, sessionId: string, workspaceId: string, isSocratic: boolean = false): Promise<string> =>
    ipcRenderer.invoke('rag:query', { query, sessionId, workspaceId, isSocratic }),
  
  onStreamStart: (callback: () => void) => {
    ipcRenderer.on('rag:stream-start', () => callback())
  },
  onStreamChunk: (callback: (chunk: string) => void) => {
    ipcRenderer.on('rag:stream-chunk', (_event, chunk) => callback(chunk))
  },
  onStreamEnd: (callback: () => void) => {
    ipcRenderer.on('rag:stream-end', () => callback())
  },

  // Quiz
  generateQuiz: (
    workspaceId: string,
    title: string,
    questionCount: number,
    chunkIds?: string[]
  ): Promise<any> =>
    ipcRenderer.invoke('quiz:generate', { workspaceId, title, questionCount, chunkIds }),
  submitQuiz: (quizId: string, answers: Record<string, number>): Promise<any> =>
    ipcRenderer.invoke('quiz:submit', { quizId, answers }),
  getQuizSessions: (workspaceId: string): Promise<any[]> =>
    ipcRenderer.invoke('quiz:getSessions', workspaceId),
  getQuizDetail: (quizId: string): Promise<any> =>
    ipcRenderer.invoke('quiz:getDetail', quizId)
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('electronAPI', api)
  } catch (error) {
    console.error('[Preload] ContextBridge error:', error)
  }
} else {
  // Fallback for non-isolated context
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.electronAPI = api
}
