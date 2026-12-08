import type Database from 'better-sqlite3'

export const MIGRATIONS: string[] = [
  // Migration 1: Schema chuẩn của Noesis
  `
  CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS workspaces (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    root_path TEXT NOT NULL UNIQUE,
    created_at INTEGER NOT NULL,
    last_indexed_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS files (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    rel_path TEXT NOT NULL,
    ext TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    mtime_ms INTEGER NOT NULL,
    content_hash TEXT,
    status TEXT NOT NULL DEFAULT 'pending'
      CHECK (status IN ('pending','indexing','indexed','error','needs_ocr')),
    error_msg TEXT,
    page_count INTEGER,
    UNIQUE (workspace_id, rel_path)
  );

  CREATE TABLE IF NOT EXISTS chunks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE,
    chunk_index INTEGER NOT NULL,
    content TEXT NOT NULL,
    heading TEXT NOT NULL DEFAULT '',
    page_start INTEGER NOT NULL,
    page_end INTEGER NOT NULL,
    label TEXT NOT NULL,
    locator_json TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_chunks_file ON chunks(file_id);

  CREATE VIRTUAL TABLE IF NOT EXISTS chunks_fts USING fts5(
    content,
    heading,
    content='chunks',
    content_rowid='id',
    tokenize='unicode61 remove_diacritics 0'
  );

  CREATE TRIGGER IF NOT EXISTS chunks_ai AFTER INSERT ON chunks BEGIN
    INSERT INTO chunks_fts(rowid, content, heading) VALUES (new.id, new.content, new.heading);
  END;

  CREATE TRIGGER IF NOT EXISTS chunks_ad AFTER DELETE ON chunks BEGIN
    INSERT INTO chunks_fts(chunks_fts, rowid, content, heading) VALUES ('delete', old.id, old.content, old.heading);
  END;

  CREATE VIRTUAL TABLE IF NOT EXISTS chunk_vectors USING vec0(
    chunk_id INTEGER PRIMARY KEY,
    embedding FLOAT[768] distance_metric=cosine
  );

  CREATE TABLE IF NOT EXISTS chat_sessions (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user','assistant')),
    content TEXT NOT NULL,
    sources_json TEXT NOT NULL DEFAULT '[]',
    mode TEXT NOT NULL DEFAULT 'rag',
    image_thumb TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_msg_session ON chat_messages(session_id, created_at);

  CREATE TABLE IF NOT EXISTS quizzes (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    config_json TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS quiz_questions (
    id TEXT PRIMARY KEY,
    quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    idx INTEGER NOT NULL,
    question TEXT NOT NULL,
    options_json TEXT NOT NULL,
    correct_index INTEGER NOT NULL,
    explanation TEXT NOT NULL,
    chunk_id INTEGER,
    source_json TEXT
  );

  CREATE TABLE IF NOT EXISTS quiz_attempts (
    id TEXT PRIMARY KEY,
    quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
    answers_json TEXT NOT NULL,
    score INTEGER NOT NULL,
    total INTEGER NOT NULL,
    submitted_at INTEGER NOT NULL
  );
  `,
  // Migration 2: Lưu bền bài giảng trực quan (JSON VisualSpec 1–4 KB hoặc HTML)
  `
  CREATE TABLE IF NOT EXISTS visual_lessons (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    html TEXT NOT NULL DEFAULT '',
    spec_json TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_visual_lessons_created ON visual_lessons(created_at DESC);
  `,
  // Migration 3: Lưu bền Side Questions (standalone, neo trên Chat, neo trên PDF text/image)
  `
  CREATE TABLE IF NOT EXISTS side_questions (
    id TEXT PRIMARY KEY,
    workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    anchor_kind TEXT NOT NULL,
    target_id TEXT,
    page INTEGER,
    anchor_json TEXT NOT NULL,
    image_base64 TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_sideq_workspace ON side_questions(workspace_id, updated_at DESC);

  CREATE TABLE IF NOT EXISTS side_question_messages (
    id TEXT PRIMARY KEY,
    thread_id TEXT NOT NULL REFERENCES side_questions(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user','assistant')),
    content TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_sideq_msg_thread ON side_question_messages(thread_id, created_at ASC);
  `
]

function checkLegacySchema(db: Database.Database): void {
  try {
    const table = db
      .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='workspaces'")
      .get() as { sql: string } | undefined

    if (table && !table.sql.includes('root_path')) {
      // Schema prototype cũ: bảng workspaces có cột 'path' thay vì 'root_path'
      // Drop các bảng cũ để migration mới tạo lại chuẩn xác theo claudeplan/02-contracts.md
      db.exec(`
        DROP TABLE IF EXISTS chunk_embeddings;
        DROP TABLE IF EXISTS chunk_vectors;
        DROP TABLE IF EXISTS chunks_fts;
        DROP TABLE IF EXISTS quiz_questions;
        DROP TABLE IF EXISTS quiz_attempts;
        DROP TABLE IF EXISTS quiz_sessions;
        DROP TABLE IF EXISTS quizzes;
        DROP TABLE IF EXISTS chat_messages;
        DROP TABLE IF EXISTS messages;
        DROP TABLE IF EXISTS chat_sessions;
        DROP TABLE IF EXISTS chunks;
        DROP TABLE IF EXISTS files;
        DROP TABLE IF EXISTS indexed_files;
        DROP TABLE IF EXISTS settings;
        DROP TABLE IF EXISTS workspaces;
      `)
      db.pragma('user_version = 0')
    }
  } catch {
    // Bỏ qua nếu có lỗi kiểm tra
  }
}

export function migrate(db: Database.Database): void {
  checkLegacySchema(db)
  const cur = (db.pragma('user_version', { simple: true }) as number) || 0
  for (let v = cur; v < MIGRATIONS.length; v++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[v])
      db.pragma(`user_version = ${v + 1}`)
    })()
  }
}
