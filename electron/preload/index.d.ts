import { ElectronAPI } from '@electron-toolkit/preload'
import {
  Workspace,
  IndexedFile,
  FileNode,
  DocxParseData,
  PptxParseData
} from '../src/types/workspace'

export interface NoesisElectronAPI {
  // Window Controls
  minimize(): Promise<void>
  maximize(): Promise<void>
  close(): Promise<void>
  isMaximized(): Promise<boolean>

  // Dialogs & Workspace
  openFolder(): Promise<string | null>
  openWorkspaceAndScan(
    folderPath?: string
  ): Promise<{ workspace: Workspace; files: IndexedFile[]; tree: FileNode } | null>
  getWorkspaceFiles(workspaceId: string): Promise<IndexedFile[]>
  getAllWorkspaces(): Promise<Workspace[]>
  getLastWorkspace(): Promise<{ workspace: Workspace; files: IndexedFile[]; tree: FileNode } | null>

  // Document & Code Readers
  readFileBuffer(filePath: string): Promise<Uint8Array>
  readText(filePath: string): Promise<string>
  readDocx(filePath: string): Promise<DocxParseData>
  readPptx(filePath: string): Promise<PptxParseData>
  createFile(parentPath: string, fileName: string): Promise<string>
  createFolder(parentPath: string, folderName: string): Promise<string>

  // Settings
  getSetting(key: string): Promise<string | null>
  setSetting(key: string, value: string): Promise<boolean>
  getAllSettings(): Promise<Record<string, string>>

  // System Stats
  getSystemStats(): Promise<{
    dbPath: string
    platform: string
    arch: string
    electronVersion: string
    nodeVersion: string
  }>

  // Indexing
  indexFile(fileId: string): Promise<boolean>

  // Chat & RAG
  createChatSession(workspaceId: string, title: string, mode: string): Promise<any>
  getChatSessions(workspaceId: string): Promise<any[]>
  getChatMessages(sessionId: string): Promise<any[]>
  ragQuery(query: string, sessionId: string, workspaceId: string): Promise<string>
  
  onStreamStart(callback: () => void): void
  onStreamChunk(callback: (chunk: string) => void): void
  onStreamEnd(callback: () => void): void
}

declare global {
  interface Window {
    electron: ElectronAPI
    electronAPI: NoesisElectronAPI
  }
}
