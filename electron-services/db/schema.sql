-- Noesis SQLite Database Schema
-- Stored at %AppData%/noesis/noesis.db

PRAGMA foreign_keys = ON;

-- 1. Workspaces
CREATE TABLE IF NOT EXISTS workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  last_indexed INTEGER
);

-- 2. Indexed Files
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

-- 3. Document Chunks
CREATE TABLE IF NOT EXISTS chunks (
  id TEXT PRIMARY KEY,
  file_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  content TEXT NOT NULL,
  page_num INTEGER NOT NULL,
  slide_title TEXT,
  bbox_json TEXT, -- JSON array of bounding boxes: [{"x": 10, "y": 20, "w": 300, "h": 15}]
  created_at INTEGER NOT NULL,
  FOREIGN KEY (file_id) REFERENCES indexed_files(id) ON DELETE CASCADE,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

-- 3.5 Vector Embeddings (requires sqlite-vec extension)
-- Note: Virtual tables cannot be created in the same transaction as normal tables sometimes,
-- but we will put it here. Use chunk rowid as the primary key.
CREATE VIRTUAL TABLE IF NOT EXISTS chunk_embeddings USING vec0(
  chunk_rowid INTEGER PRIMARY KEY,
  embedding float[768]
);

-- 4. Chat Sessions
CREATE TABLE IF NOT EXISTS chat_sessions (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  title TEXT NOT NULL,
  mode TEXT NOT NULL CHECK(mode IN ('rag', 'socratic')) DEFAULT 'rag',
  created_at INTEGER NOT NULL,
  FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
);

-- 5. Chat Messages
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('user', 'ai', 'system')),
  content TEXT NOT NULL,
  citations_json TEXT, -- JSON array of citations
  metadata_json TEXT, -- latency, token count, etc.
  timestamp INTEGER NOT NULL,
  FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE
);

-- 6. Quiz Sessions & Questions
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
  options_json TEXT NOT NULL, -- JSON array of 4 options
  correct_index INTEGER NOT NULL,
  explanation TEXT NOT NULL,
  user_answer INTEGER,
  source_chunk_id TEXT,
  source_page INTEGER,
  FOREIGN KEY (quiz_id) REFERENCES quiz_sessions(id) ON DELETE CASCADE
);

-- 7. App Settings Key-Value Store
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
