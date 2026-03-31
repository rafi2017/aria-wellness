const Database = require('better-sqlite3');
const path     = require('path');
const fs       = require('fs');

// In production (Railway) use the persistent volume path; locally use project root
const DATA_DIR = process.env.DATA_DIR || __dirname;
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = process.env.DATABASE_PATH || path.join(DATA_DIR, 'aria.db');
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    first_name    TEXT NOT NULL,
    last_name     TEXT NOT NULL,
    email         TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'client',
    therapist_id  INTEGER REFERENCES users(id),
    created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id     INTEGER NOT NULL REFERENCES users(id),
    therapist_id  INTEGER REFERENCES users(id),
    started_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
    ended_at      DATETIME,
    summary       TEXT,
    homework      TEXT
  );

  CREATE TABLE IF NOT EXISTS messages (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL REFERENCES sessions(id),
    role       TEXT NOT NULL,
    content    TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS session_notes (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id          INTEGER UNIQUE NOT NULL REFERENCES sessions(id),
    client_id           INTEGER NOT NULL REFERENCES users(id),
    therapist_id        INTEGER REFERENCES users(id),
    presenting_problem  TEXT,
    mental_status       TEXT,
    symptoms_functioning TEXT,
    session_process     TEXT,
    interventions       TEXT,
    response_to_tx      TEXT,
    homework_assigned   TEXT,
    plan_next_session   TEXT,
    additional_notes    TEXT,
    generated_at        DATETIME DEFAULT CURRENT_TIMESTAMP,
    pdf_path            TEXT,
    client_pdf_path     TEXT,
    emailed_at          DATETIME
  );
`);

// Add client_pdf_path column if it doesn't exist yet (safe migration)
try {
  db.prepare('ALTER TABLE session_notes ADD COLUMN client_pdf_path TEXT').run();
} catch {}  // column already exists — ignore

module.exports = db;
