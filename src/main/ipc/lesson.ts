import { writeFile } from 'fs/promises'
import { BrowserWindow, dialog } from 'electron'
import { z } from 'zod'
import type { Content } from '@google/genai'
import {
  LessonCache,
  extractVisualLesson,
  stripInjectedLessonScripts,
  wrapLessonHtml
} from '@shared/visual-lesson'
import { handle } from './register'
import { AppException } from '../ai/errors'
import { generateOnce } from '../ai/generate'
import { LESSON_FIX_SYSTEM } from '../ai/prompts'
import { renderLessonMathInHtml } from '../core/render-lesson-math'
import { getVisualLessonById, saveVisualLesson } from '../db/lesson-repo'
import type { VisualLesson } from '@shared/types'

// Bộ nhớ đệm RAM (read-through) kết hợp lưu bền SQLite để link bài giảng không chết khi mở lại app
export const lessonCache = new LessonCache(25, 2 * 60 * 60 * 1000)

export function persistLesson(lesson: VisualLesson): void {
  lessonCache.set(lesson)
  try {
    saveVisualLesson(lesson)
  } catch {
    // fallback RAM cache nếu DB chưa sẵn sàng (vd unit test không mở DB)
  }
}

export function loadLesson(lessonId: string): VisualLesson | null {
  const cached = lessonCache.get(lessonId)
  if (cached) return cached
  try {
    const fromDb = getVisualLessonById(lessonId)
    if (fromDb) {
      lessonCache.set(fromDb)
      return fromDb
    }
  } catch {
    // ignore
  }
  return null
}

function toSafeHtmlFileName(title: string): string {
  const cleaned = title
    .replace(/[<>:"/\\|?*]+/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return cleaned || 'bai-giang-truc-quan'
}

export function registerLessonIpc(): void {
  handle(
    'lesson:get',
    z.object({
      lessonId: z.string().min(1)
    }),
    (req) => {
      return loadLesson(req.lessonId)
    }
  )

  handle(
    'lesson:saveHtml',
    z.object({
      lessonId: z.string().min(1)
    }),
    async (req) => {
      const lesson = loadLesson(req.lessonId)
      if (!lesson) {
        throw new AppException(
          'NOT_FOUND',
          'Không tìm thấy bài giảng tương tác này trong cơ sở dữ liệu.'
        )
      }

      const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
      const isSpecOnly = Boolean(lesson.spec && !lesson.html)
      const dialogOpts: Electron.SaveDialogOptions = isSpecOnly
        ? {
            title: 'Lưu đặc tả bài giảng (JSON)',
            defaultPath: `${toSafeHtmlFileName(lesson.title)}.json`,
            filters: [{ name: 'JSON Files', extensions: ['json'] }]
          }
        : {
            title: 'Lưu bài giảng HTML',
            defaultPath: `${toSafeHtmlFileName(lesson.title)}.html`,
            filters: [{ name: 'HTML Files', extensions: ['html'] }]
          }

      const result = win
        ? await dialog.showSaveDialog(win, dialogOpts)
        : await dialog.showSaveDialog(dialogOpts)

      if (result.canceled || !result.filePath) {
        return { savedPath: null }
      }

      const payload = isSpecOnly ? JSON.stringify(lesson.spec, null, 2) : lesson.html
      await writeFile(result.filePath, payload, 'utf-8')
      return { savedPath: result.filePath }
    }
  )

  handle(
    'lesson:fixHtml',
    z.object({
      lessonId: z.string().min(1),
      errorMessage: z.string().min(1)
    }),
    async (req) => {
      const lesson = loadLesson(req.lessonId)
      if (!lesson) {
        throw new AppException(
          'NOT_FOUND',
          'Không tìm thấy bài giảng tương tác này trong cơ sở dữ liệu.'
        )
      }

      const cleanHtml = stripInjectedLessonScripts(lesson.html)
      const userPrompt = `LỖI RUNTIME:\n${req.errorMessage}\n\nMÃ HTML CẦN SỬA:\n\`\`\`html\n${cleanHtml}\n\`\`\``
      const contents: Content[] = [{ role: 'user', parts: [{ text: userPrompt }] }]

      const raw = await generateOnce({
        system: LESSON_FIX_SYSTEM,
        contents,
        temperature: 0.1,
        disableThinking: true
      })

      const extracted = extractVisualLesson(raw, lesson.id, lesson.title)
      let nextLesson = extracted.lesson
      if (!nextLesson && /<(?:html|canvas|svg|body|div)\b/i.test(raw)) {
        const wrapped = wrapLessonHtml(raw, lesson.title)
        nextLesson = {
          id: lesson.id,
          title: wrapped.title,
          html: wrapped.html,
          createdAt: Date.now()
        }
      }

      if (!nextLesson) {
        throw new AppException('API_ERROR', 'AI không trả về mã HTML hợp lệ để sửa lỗi. Hãy thử lại.')
      }

      const fixedHtml = renderLessonMathInHtml(nextLesson.html)
      const updated = {
        ...nextLesson,
        id: lesson.id,
        html: fixedHtml,
        createdAt: Date.now()
      }
      persistLesson(updated)
      return updated
    }
  )
}
