import type { CreateStatusHistoryInput, StatusHistoryEntry } from '../../shared/types/item'
import { getDb } from '../database/sqlite'

export function createStatusHistory(input: CreateStatusHistoryInput): StatusHistoryEntry {
  const db = getDb()
  const insertStmt = db.prepare(`
    INSERT INTO status_history (
      item_id,
      from_status,
      to_status,
      note,
      created_at
    ) VALUES (?, ?, ?, ?, ?)
  `)

  const result = insertStmt.run(
    input.item_id,
    input.from_status,
    input.to_status,
    input.note ?? null,
    input.created_at
  )

  const selectStmt = db.prepare(`
    SELECT id, item_id, from_status, to_status, note, created_at
    FROM status_history
    WHERE id = ?
  `)

  const created = selectStmt.get(Number(result.lastInsertRowid)) as unknown as StatusHistoryEntry | undefined
  if (!created) {
    throw new Error('Failed to load newly created status history entry')
  }
  return created
}

export function findHistoryByItemId(itemId: number): StatusHistoryEntry[] {
  const db = getDb()
  const stmt = db.prepare(`
    SELECT id, item_id, from_status, to_status, note, created_at
    FROM status_history
    WHERE item_id = ?
    ORDER BY created_at ASC, id ASC
  `)

  return stmt.all(itemId) as unknown as StatusHistoryEntry[]
}
