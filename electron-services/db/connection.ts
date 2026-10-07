import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync, readFileSync } from 'fs'
import * as sqliteVec from 'sqlite-vec'

let db: Database.Database | null = null

export function getDatabasePath(): string {
  // Use app userData directory or fallback
  const baseDir = app ? app.getPath('userData') : join(process.env.APPDATA || '.', 'noesis')
  return join(baseDir, 'noesis.db')
}

export function initDatabase(): Database.Database {
  if (db) return db

  const dbPath = getDatabasePath()
  const dbDir = join(dbPath, '..')

  if (!existsSync(dbDir)) {
    mkdirSync(dbDir, { recursive: true })
  }

  console.log(`[DB] Initializing SQLite database at: ${dbPath}`)
  db = new Database(dbPath)

  // Load sqlite-vec extension
  try {
    sqliteVec.load(db)
    console.log('[DB] Loaded sqlite-vec extension successfully.')
  } catch (error) {
    console.error('[DB] Failed to load sqlite-vec extension:', error)
  }

  // Enable WAL mode for better concurrency performance
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  // Load and execute schema
  try {
    const schemaPath = join(__dirname, 'schema.sql')
    if (existsSync(schemaPath)) {
      const schemaSql = readFileSync(schemaPath, 'utf-8')
      db.exec(schemaSql)
    } else {
      // Fallback schema execution if schema.sql is not copied to dist
      executeDefaultSchema(db)
    }
  } catch (error) {
    console.warn('[DB] Schema file load error, falling back to embedded schema:', error)
    executeDefaultSchema(db)
  }

  console.log('[DB] Database initialized and migrations applied successfully.')
  return db
}

export function getDb(): Database.Database {
  if (!db) {
    return initDatabase()
  }
  return db
}

export function closeDatabase(): void {
  if (db) {
    db.close()
    db = null
    console.log('[DB] Database connection closed.')
  }
}

function executeDefaultSchema(database: Database.Database): void {
  database.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS workspaces (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      path TEXT NOT NULL UNIQUE,
      created_at INTEGER NOT NULL,
      last_indexed INTEGER
    );

    CREATE TABLE IF NOT EXISTS indexed_files (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      filename TEXT NOT NULL,
      file_type TEXT NOT NULL CHECK(file_type IN ('pdf', 'pptx', 'docx')),
      file_path TEXT NOT NULL,
      total_pages INTEGER NOT NULL DEFAULT 1,
      chunk_count INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS chunks (
      id TEXT PRIMARY KEY,
      file_id TEXT NOT NULL,
      workspace_id TEXT NOT NULL,
      content TEXT NOT NULL,
      page_num INTEGER NOT NULL,
      slide_title TEXT,
      bbox_json TEXT,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (file_id) REFERENCES indexed_files(id) ON DELETE CASCADE,
      FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS chunk_embeddings USING vec0(
      chunk_rowid INTEGER PRIMARY KEY,
      embedding float[768]
    );

    CREATE TABLE IF NOT EXISTS chat_sessions (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      title TEXT NOT NULL,
      mode TEXT NOT NULL CHECK(mode IN ('rag', 'socratic')) DEFAULT 'rag',
      created_at INTEGER NOT NULL,
      FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('user', 'ai', 'system')),
      content TEXT NOT NULL,
      citations_json TEXT,
      metadata_json TEXT,
      timestamp INTEGER NOT NULL,
      FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS quiz_sessions (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      title TEXT NOT NULL,
      score REAL,
      created_at INTEGER NOT NULL,
      completed_at INTEGER,
      FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS quiz_questions (
      id TEXT PRIMARY KEY,
      quiz_id TEXT NOT NULL,
      question TEXT NOT NULL,
      options_json TEXT NOT NULL,
      correct_index INTEGER NOT NULL,
      explanation TEXT NOT NULL,
      user_answer INTEGER,
      source_chunk_id TEXT,
      source_page INTEGER,
      FOREIGN KEY (quiz_id) REFERENCES quiz_sessions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `)
}
