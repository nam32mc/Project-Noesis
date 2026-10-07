/**
 * ===================================================================================
 * IPC ROUTER / HANDLERS (electron-services/ipc-handlers.ts)
 * ===================================================================================
 * Vai trò:
 *  - "Trạm kiểm soát trung tâm" nhận tất cả các yêu cầu IPC từ Renderer (React).
 *  - Gọi đến các service tầng backend:
 *      + Thao tác CSDL (SQLite / better-sqlite3): lưu workspace, lưu file, lưu chat session.
 *      + Parser tài liệu: PDF (pdfjs), DOCX (mammoth), PPTX (pptx2json).
 *      + Indexing & Embedding: Chunker cắt nhỏ văn bản -> Embedding sinh vector -> sqlite-vec.
 *      + RAG & LLM: Tìm kiếm vector tương đồng -> Ghép context -> Gọi Gemini / Local API stream về UI.
 * ===================================================================================
 */

import { ipcMain, dialog, BrowserWindow } from 'electron'
import { promises as fs } from 'fs'
import * as path from 'path'
import { getSetting, setSetting, getAllSettings } from './db/settings-repo'
import { getDatabasePath } from './db/connection'
import { createOrGetWorkspace, getAllWorkspaces } from './db/workspace-repo'
import { saveIndexedFiles, getFilesByWorkspace } from './db/file-repo'
import { scanDirectoryTree } from './parsers/scanner'
import { parseDocxToHtml } from './parsers/word-parser'
import { parsePptxSlides } from './parsers/pptx-parser'
import { indexFile } from './indexing/indexer'
import { chatRepo } from './db/chat-repo'
import { searchVectorStore } from './indexing/vector-store'
import { askGeminiStream } from './llm/gemini-client'

export function registerIpcHandlers(): void {
  // 1. Điều khiển cửa sổ (Window Controls)
  ipcMain.handle('window:minimize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win) win.minimize()
  })

  ipcMain.handle('window:maximize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win) {
      if (win.isMaximized()) {
        win.unmaximize()
      } else {
        win.maximize()
      }
    }
  })

  ipcMain.handle('window:close', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win) win.close()
  })

  ipcMain.handle('window:isMaximized', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    return win ? win.isMaximized() : false
  })

  // 2. Open Folder Dialog & Workspace Scanning
  ipcMain.handle('dialog:openFolder', async (event) => {
    try {
      const win = BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getFocusedWindow()
      const dialogOpts = {
        properties: ['openDirectory'] as 'openDirectory'[],
        title: 'Mở Thư Mục Tài Liệu Học Tập (Noesis Workspace)'
      }
      const result = win
        ? await dialog.showOpenDialog(win, dialogOpts)
        : await dialog.showOpenDialog(dialogOpts)
      return result.canceled ? null : result.filePaths[0]
    } catch (err) {
      console.error('[IPC] Error in dialog:openFolder:', err)
      return null
    }
  })

  ipcMain.handle('workspace:openAndScan', async (event, folderPathInput?: string) => {
    try {
      let targetPath = folderPathInput

      if (!targetPath) {
        const win = BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getFocusedWindow()
        const dialogOpts = {
          properties: ['openDirectory'] as 'openDirectory'[],
          title: 'Mở Thư Mục Tài Liệu Học Tập (Noesis Workspace)'
        }

        const result = win
          ? await dialog.showOpenDialog(win, dialogOpts)
          : await dialog.showOpenDialog(dialogOpts)

        if (result.canceled || result.filePaths.length === 0) {
          console.log('[IPC] User canceled folder picker.')
          return null
        }
        targetPath = result.filePaths[0]
      }

      console.log(`[IPC] Scanning workspace folder: ${targetPath}`)
      const workspace = createOrGetWorkspace(targetPath)
      const scanResult = await scanDirectoryTree(targetPath)

      const indexedFiles = saveIndexedFiles(
        workspace.id,
        scanResult.files.map((f) => ({
          filename: f.filename,
          file_type: f.file_type,
          file_path: f.file_path,
          total_pages: 1
        }))
      )

      console.log(
        `[IPC] Workspace loaded: ${workspace.name}, found ${indexedFiles.length} documents.`
      )
      return {
        workspace,
        files: indexedFiles,
        tree: scanResult.tree
      }
    } catch (error: any) {
      console.error('[IPC] Error in workspace:openAndScan:', error)
      throw error
    }
  })

  ipcMain.handle('workspace:getFiles', (_event, workspaceId: string) => {
    return getFilesByWorkspace(workspaceId)
  })

  ipcMain.handle('workspace:getAll', () => {
    return getAllWorkspaces()
  })

  ipcMain.handle('workspace:getLast', async () => {
    try {
      const all = getAllWorkspaces()
      if (!all || all.length === 0) return null
      const last = all[0]
      const scanResult = await scanDirectoryTree(last.path)
      const files = getFilesByWorkspace(last.id)
      return {
        workspace: last,
        files,
        tree: scanResult.tree
      }
    } catch (error) {
      console.warn('[IPC] Error restoring last workspace:', error)
      return null
    }
  })

  // 3. Document & Code File Readers
  ipcMain.handle('file:readBuffer', async (_event, filePath: string) => {
    try {
      const buffer = await fs.readFile(filePath)
      return new Uint8Array(buffer)
    } catch (error: any) {
      console.error(`[IPC] Error reading file buffer at ${filePath}:`, error)
      throw error
    }
  })

  ipcMain.handle('file:readText', async (_event, filePath: string) => {
    try {
      return await fs.readFile(filePath, 'utf-8')
    } catch (error: any) {
      console.error(`[IPC] Error reading text file at ${filePath}:`, error)
      throw error
    }
  })

  ipcMain.handle('file:readDocx', async (_event, filePath: string) => {
    try {
      return await parseDocxToHtml(filePath)
    } catch (error: any) {
      console.error(`[IPC] Error reading docx at ${filePath}:`, error)
      throw error
    }
  })

  ipcMain.handle('file:readPptx', async (_event, filePath: string) => {
    try {
      return await parsePptxSlides(filePath)
    } catch (error: any) {
      console.error(`[IPC] Error reading pptx at ${filePath}:`, error)
      throw error
    }
  })

  ipcMain.handle(
    'file:create',
    async (_event, { parentPath, fileName }: { parentPath: string; fileName: string }) => {
      try {
        const fullPath = path.join(parentPath, fileName)
        await fs.writeFile(fullPath, '', 'utf-8')
        return fullPath
      } catch (error: any) {
        console.error(`[IPC] Error creating file at ${parentPath}:`, error)
        throw error
      }
    }
  )

  ipcMain.handle(
    'file:createFolder',
    async (_event, { parentPath, folderName }: { parentPath: string; folderName: string }) => {
      try {
        const fullPath = path.join(parentPath, folderName)
        await fs.mkdir(fullPath, { recursive: true })
        return fullPath
      } catch (error: any) {
        console.error(`[IPC] Error creating folder at ${parentPath}:`, error)
        throw error
      }
    }
  )

  // 4. Settings Key-Value Store
  ipcMain.handle('settings:get', (_event, key: string) => {
    return getSetting(key)
  })

  ipcMain.handle('settings:set', (_event, { key, value }: { key: string; value: string }) => {
    setSetting(key, value)
    return true
  })

  ipcMain.handle('settings:getAll', () => {
    return getAllSettings()
  })

  // 5. System Info
  ipcMain.handle('system:getStats', () => {
    return {
      dbPath: getDatabasePath(),
      platform: process.platform,
      arch: process.arch,
      electronVersion: process.versions.electron,
      nodeVersion: process.versions.node
    }
  })

  // 6. Indexing
  ipcMain.handle('indexer:start', async (_event, fileId: string) => {
    try {
      await indexFile(fileId)
      return true
    } catch (error: any) {
      console.error(`[IPC] Error indexing file ${fileId}:`, error)
      throw error
    }
  })

  // 7. Quản lý Chat & Thực thi RAG (Tuần 3)
  ipcMain.handle('chat:createSession', (_event, { workspaceId, title, mode }) => {
    return chatRepo.createSession(workspaceId, title, mode)
  })

  ipcMain.handle('chat:getSessions', (_event, workspaceId: string) => {
    return chatRepo.getSessions(workspaceId)
  })

  ipcMain.handle('chat:getMessages', (_event, sessionId: string) => {
    return chatRepo.getMessages(sessionId)
  })

  /**
   * KÊNH RAG CỐT LÕI (rag:query):
   * 1. Nhận câu hỏi (query) từ React UI.
   * 2. Gọi searchVectorStore: dùng cosine similarity trên bảng chunk_embeddings để lấy Top 5 đoạn trích phù hợp nhất.
   * 3. Gọi askGeminiStream: ghép câu hỏi + 5 đoạn trích thành System Prompt RAG, stream câu trả lời về UI.
   */
  ipcMain.handle('rag:query', async (event, { query, sessionId, workspaceId }) => {
    try {
      // Bước 1: Vector Search trong CSDL sqlite-vec
      const searchResults = await searchVectorStore(workspaceId, query, 5)
      
      // Bước 2: Gọi LLM (Gemini Cloud hoặc Local API) và stream token về Renderer qua WebContents
      const answer = await askGeminiStream(sessionId, query, searchResults, event.sender)
      
      return answer
    } catch (error: any) {
      console.error('[IPC] Error in RAG query:', error)
      throw error
    }
  })

  console.log('[IPC] All baseline, Week 2, and Week 3 IPC handlers registered successfully.')
}
