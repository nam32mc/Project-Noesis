import type { VisualLesson } from '@shared/types'
import { parseVisualSpecJson } from '@shared/visual-spec'
import { getDb } from './connection'

interface VisualLessonRow {
  id: string
  title: string
  html: string
  spec_json: string | null
  created_at: number
}

export function saveVisualLesson(lesson: VisualLesson): void {
  const db = getDb()
  db.prepare(
    `INSERT INTO visual_lessons (id, title, html, spec_json, created_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       html = excluded.html,
       spec_json = excluded.spec_json,
       created_at = excluded.created_at`
  ).run(
    lesson.id,
    lesson.title,
    lesson.html || '',
    lesson.spec ? JSON.stringify(lesson.spec) : null,
    lesson.createdAt
  )
}

export function getVisualLessonById(id: string): VisualLesson | null {
  const db = getDb()
  const row = db
    .prepare('SELECT id, title, html, spec_json, created_at FROM visual_lessons WHERE id = ?')
    .get(id) as VisualLessonRow | undefined

  if (!row) return null

  let spec: VisualLesson['spec']
  if (row.spec_json) {
    const parsed = parseVisualSpecJson(row.spec_json)
    if (parsed.spec) {
      spec = parsed.spec
    }
  }

  return {
    id: row.id,
    title: row.title,
    html: row.html,
    ...(spec ? { spec } : {}),
    createdAt: row.created_at
  }
}
