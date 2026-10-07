/**
 * ===================================================================================
 * ELECTRON MAIN PROCESS ENTRY POINT (noesis/electron/main/index.ts)
 * ===================================================================================
 * Vai trò:
 *  - Quản lý vòng đời (lifecycle) của ứng dụng Desktop Electron trên hệ điều hành.
 *  - Khởi tạo BrowserWindow (cửa sổ ứng dụng hiển thị giao diện React).
 *  - Khởi tạo Database SQLite + vector extension (sqlite-vec) qua initDatabase().
 *  - Đăng ký các IPC Handlers để nhận lệnh từ Renderer UI (ipc-handlers.ts).
 * 
 * Mô hình bảo mật (Security):
 *  - contextIsolation: true  => Cách ly hoàn toàn môi trường Node.js với giao diện web.
 *  - nodeIntegration: false  => Ngăn chặn tấn công XSS thực thi lệnh hệ thống tùy tiện.
 *  - preload script          => Chỉ expose các hàm an toàn có kiểm soát qua window.electronAPI.
 * ===================================================================================
 */

import { app, shell, BrowserWindow } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { initDatabase, closeDatabase } from '../../electron-services/db/connection'
import { registerIpcHandlers } from '../../electron-services/ipc-handlers'

// Vô hiệu hóa GPU shader disk cache crash trên một số bản Windows
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache')

/**
 * Hàm tạo cửa sổ chính của ứng dụng (BrowserWindow)
 */
function createWindow(): BrowserWindow {
  console.log('[Main] Creating BrowserWindow...')
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 980,
    minHeight: 640,
    show: false,
    frame: true, // Giữ standard frame có tiêu đề để đảm bảo tính ổn định
    title: 'Noesis — AI Study Workspace',
    backgroundColor: '#181818',
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'), // Script cầu nối IPC
      sandbox: false,
      contextIsolation: true, // Bảo mật: Không cho web can thiệp thẳng Node.js
      nodeIntegration: false  // Bảo mật: Renderer không có quyền 'require' trực tiếp
    }
  })

  mainWindow.on('ready-to-show', () => {
    console.log('[Main] ready-to-show event fired. Showing window now.')
    mainWindow.show()
    mainWindow.focus()
  })

  mainWindow.on('close', () => {
    console.log('[Main] Window "close" event fired.')
  })

  mainWindow.on('closed', () => {
    console.log('[Main] Window "closed" event fired.')
  })

  mainWindow.webContents.on('render-process-gone', (_e, details) => {
    console.error('[Main] Renderer process gone:', details)
  })

  mainWindow.webContents.on('did-fail-load', (_e, code, desc, url) => {
    console.error('[Main] did-fail-load:', url, desc, code)
  })

  mainWindow.webContents.on('console-message', (_e, level, message, line, sourceId) => {
    console.log(`[Renderer Console] [${level}] ${message} (${sourceId}:${line})`)
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    console.log('[Main] Loading dev renderer URL:', process.env['ELECTRON_RENDERER_URL'])
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return mainWindow
}

process.on('uncaughtException', (err) => {
  console.error('[Main] Uncaught Exception:', err)
})

process.on('unhandledRejection', (reason) => {
  console.error('[Main] Unhandled Rejection:', reason)
})

app.whenReady().then(() => {
  console.log('[Main] App is ready.')
  electronApp.setAppUserModelId('com.noesis.app')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  try {
    initDatabase()
  } catch (error) {
    console.error('[Main] Failed to initialize database:', error)
  }

  registerIpcHandlers()
  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  console.log('[Main] window-all-closed event fired.')
  closeDatabase()
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
