import { BrowserWindow } from 'electron'
import { z } from 'zod'
import { handle } from './register'

export function registerWindowIpc(): void {
  handle('win:minimize', z.undefined(), (_req, e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    win?.minimize()
  })

  handle('win:toggleMaximize', z.undefined(), (_req, e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    if (!win) return false
    if (win.isMaximized()) {
      win.unmaximize()
      return false
    } else {
      win.maximize()
      return true
    }
  })

  handle('win:close', z.undefined(), (_req, e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    win?.close()
  })
}
