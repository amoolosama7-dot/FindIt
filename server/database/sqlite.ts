import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

let dbInstance: DatabaseSync | null = null
let activeDbPath: string | null = null

export function resolveDatabasePath(): string {
  const configuredPath = process.env.FINDIT_DB_PATH?.trim()
  if (configuredPath) {
    return path.resolve(configuredPath)
  }
  return path.resolve(process.cwd(), 'data', 'findit.sqlite')
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference_code TEXT UNIQUE NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('lost', 'found')),
      title TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('electronics', 'documents', 'keys', 'bags', 'wallets', 'accessories', 'other')),
      description TEXT NOT NULL,
      location TEXT NOT NULL,
      event_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
      reporter_name TEXT NOT NULL,
      contact_info TEXT NOT NULL,
      manage_token_hash TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS status_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL,
      from_status TEXT CHECK (from_status IS NULL OR from_status IN ('open', 'in_progress', 'resolved', 'closed')),
      to_status TEXT NOT NULL CHECK (to_status IN ('open', 'in_progress', 'resolved', 'closed')),
      note TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_items_status ON items(status);
    CREATE INDEX IF NOT EXISTS idx_items_type ON items(type);
    CREATE INDEX IF NOT EXISTS idx_items_category ON items(category);
    CREATE INDEX IF NOT EXISTS idx_status_history_item_id ON status_history(item_id);
  `)
}

export function getDb(): DatabaseSync {
  const targetPath = resolveDatabasePath()

  if (dbInstance && activeDbPath === targetPath) {
    return dbInstance
  }

  if (dbInstance && activeDbPath !== targetPath) {
    closeDb()
  }

  fs.mkdirSync(path.dirname(targetPath), { recursive: true })

  const db = new DatabaseSync(targetPath)
  initializeSchema(db)

  dbInstance = db
  activeDbPath = targetPath
  return db
}

export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close()
    dbInstance = null
    activeDbPath = null
  }
}

export function runInTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb()
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn(db)
    db.exec('COMMIT')
    return result
  } catch (error) {
    try {
      db.exec('ROLLBACK')
    } catch {
      // Ignore rollback errors if the transaction was already closed
    }
    throw error
  }
}
