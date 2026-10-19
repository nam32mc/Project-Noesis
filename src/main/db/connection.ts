import Database from 'better-sqlite3'
import * as sqliteVec from 'sqlite-vec'
import { app } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync } from 'fs'
import { migrate } from './migrations'

let db: Database.Database | null = null

export function getDb(): Database.Database {
  if (db) return db

  const dbDir = app.getPath('userData')
  if (!existsSync(dbDir)) {
    mkdirSync(dbDir, { recursive: true })
  }

  const dbPath = join(dbDir, 'noesis.db')
  db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  // Load sqlite-vec extension
  const ext = sqliteVec.getLoadablePath().replace('app.asar', 'app.asar.unpacked')
  db.loadExtension(ext)

  // Apply migrations
  migrate(db)

  return db
}

export function closeDb(): void {
  db?.close()
  db = null
}
