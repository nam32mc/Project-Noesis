import { app, BrowserWindow } from 'electron'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { createMainWindow } from './window'
import { getDb, closeDb } from './db/connection'
import { registerAllIpc } from './ipc'
import { logger } from './logger'

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.noesis.app')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Khởi tạo DB & migrations
  try {
    const db = getDb()
    const version = db.pragma('user_version', { simple: true })
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
      .all() as { name: string }[]
    logger.info(`Database initialized successfully. user_version=${version}`)
    logger.info(`Tables: ${tables.map((t) => t.name).join(', ')}`)
  } catch (err) {
    logger.error('Failed to initialize database', err)
  }

  // Đăng ký toàn bộ IPC handlers
  registerAllIpc()

  // Tạo cửa sổ chính
  createMainWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

app.on('before-quit', () => {
  closeDb()
  logger.info('Application quitting, database closed.')
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
