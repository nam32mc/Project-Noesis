import { getDb } from './connection'

export function getMeta(key: string): string | null {
  const db = getDb()
  const row = db.prepare('SELECT value FROM meta WHERE key = ?').get(key) as
    { value: string } | undefined
  return row ? row.value : null
}

export function setMeta(key: string, value: string): void {
  const db = getDb()
  db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').run(key, value)
}

export function deleteMeta(key: string): void {
  const db = getDb()
  db.prepare('DELETE FROM meta WHERE key = ?').run(key)
}
