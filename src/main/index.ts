import { app, BrowserWindow, protocol } from 'electron'
import { join } from 'path'
import { readFile } from 'fs/promises'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { createMainWindow } from './window'
import { getDb, closeDb } from './db/connection'
import { registerAllIpc } from './ipc'
import { lessonCache, loadLesson } from './ipc/lesson'
import { logger } from './logger'
import { runEval, type EvalRunOpts } from './eval/run-eval'

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'noesis-lesson',
    privileges: { standard: true, secure: true }
  }
])

// Bắt mọi lỗi chưa xử lý ở Main: ghi log, KHÔNG thoát app (plan W9-T3 dòng 19)
process.on('uncaughtException', (err) => {
  logger.error('uncaughtException', err)
})
process.on('unhandledRejection', (reason) => {
  logger.error('unhandledRejection', reason)
})

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.noesis.app')

  protocol.handle('noesis-lesson', async (request) => {
    const url = new URL(request.url)

    // Phục vụ thư viện đóng gói 100% offline cho sandbox HTML (Chart.js, Math.js, KaTeX + fonts)
    if (url.hostname === 'assets') {
      const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '')
      const nodeModules = join(app.getAppPath(), 'node_modules')
      let targetPath: string | null = null
      let contentType = 'application/octet-stream'

      if (rel === 'chart.umd.js') {
        targetPath = join(nodeModules, 'chart.js', 'dist', 'chart.umd.js')
        contentType = 'application/javascript; charset=utf-8'
      } else if (rel === 'math.js') {
        targetPath = join(nodeModules, 'mathjs', 'lib', 'browser', 'math.js')
        contentType = 'application/javascript; charset=utf-8'
      } else if (rel === 'katex.min.js') {
        targetPath = join(nodeModules, 'katex', 'dist', 'katex.min.js')
        contentType = 'application/javascript; charset=utf-8'
      } else if (rel === 'katex.min.css') {
        targetPath = join(nodeModules, 'katex', 'dist', 'katex.min.css')
        contentType = 'text/css; charset=utf-8'
      } else if (rel.startsWith('fonts/')) {
        const fontFile = rel.slice('fonts/'.length)
        if (/^[a-zA-Z0-9._-]+$/.test(fontFile)) {
          targetPath = join(nodeModules, 'katex', 'dist', 'fonts', fontFile)
          contentType = fontFile.endsWith('.woff2')
            ? 'font/woff2'
            : fontFile.endsWith('.woff')
              ? 'font/woff'
              : 'font/ttf'
        }
      }

      if (!targetPath) {
        return new Response('Asset not found', { status: 404 })
      }
      try {
        const buf = await readFile(targetPath)
        return new Response(buf, {
          status: 200,
          headers: {
            'Content-Type': contentType,
            'Cache-Control': 'public, max-age=86400'
          }
        })
      } catch {
        return new Response('Asset read failed', { status: 404 })
      }
    }

    const rawId =
      url.hostname && url.hostname !== 'lesson'
        ? url.hostname
        : url.pathname.replace(/^\/+/, '').replace(/\/+$/, '')
    const id = decodeURIComponent(rawId)
    const lesson = loadLesson(id)

    if (!lesson) {
      return new Response(
        '<!doctype html><html lang="vi"><body style="margin:0;padding:24px;background:#1e1e1e;color:#cccccc;font-family:sans-serif"><h3>Không tìm thấy bài giảng tương tác</h3><p>Hãy gửi lại câu hỏi trong khung chat để tạo bản mới.</p></body></html>',
        {
          status: 404,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline';"
          }
        }
      )
    }

    return new Response(lesson.html, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy':
          "default-src 'none'; script-src 'unsafe-inline' noesis-lesson:; style-src 'unsafe-inline' noesis-lesson:; img-src data: blob: noesis-lesson:; font-src data: noesis-lesson:;"
      }
    })
  })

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

  // Dev-only: chạy eval tự động qua pipeline thật rồi thoát (plan W10-T4).
  // NOESIS_EVAL='{"workspaceId":"...","modes":["bm25","vector","hybrid"],"withRerank":false,"withGeneration":false}'
  const evalCfg = process.env.NOESIS_EVAL
  if (evalCfg && !app.isPackaged) {
    void (async () => {
      try {
        const cfg = JSON.parse(evalCfg) as EvalRunOpts
        const res = await runEval(cfg, (p) => logger.info(`[eval] ${p.done}/${p.total} — ${p.message}`))
        logger.info(`[eval] DONE → ${res.reportPath}`)
        console.log(`[eval] DONE → ${res.reportPath}`)
      } catch (e) {
        logger.error('[eval] FAILED', e)
        console.error('[eval] FAILED', e)
      } finally {
        app.quit()
      }
    })()
  }

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

app.on('before-quit', () => {
  lessonCache.clear()
  closeDb()
  logger.info('Application quitting, database closed.')
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
