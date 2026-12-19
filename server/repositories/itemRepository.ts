import type {
  CreateItemRecordInput,
  Item,
  ItemFilters,
  ItemRecord,
  ItemStats,
  ItemStatus
} from '../../shared/types/item'
import { getDb } from '../database/sqlite'

const PUBLIC_ITEM_COLUMNS = `
  id,
  reference_code,
  type,
  title,
  category,
  description,
  location,
  event_date,
  status,
  reporter_name,
  contact_info,
  created_at,
  updated_at
`

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&')
}

export function createItem(input: CreateItemRecordInput): Item {
  const db = getDb()
  const insertStmt = db.prepare(`
    INSERT INTO items (
      reference_code,
      type,
      title,
      category,
      description,
      location,
      event_date,
      status,
      reporter_name,
      contact_info,
      manage_token_hash,
      created_at,
      updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)

  const result = insertStmt.run(
    input.reference_code,
    input.type,
    input.title,
    input.category,
    input.description,
    input.location,
    input.event_date,
    input.status,
    input.reporter_name,
    input.contact_info,
    input.manage_token_hash,
    input.created_at,
    input.updated_at
  )

  const created = findItemById(Number(result.lastInsertRowid))
  if (!created) {
    throw new Error('Failed to load newly created item')
  }
  return created
}

export function findItems(filters: ItemFilters = {}): Item[] {
  const db = getDb()
  const conditions: string[] = []
  const params: Array<string> = []

  const searchQuery = filters.q?.trim()
  if (searchQuery) {
    const pattern = `%${escapeLikePattern(searchQuery)}%`
    conditions.push("(title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\' OR location LIKE ? ESCAPE '\\')")
    params.push(pattern, pattern, pattern)
  }

  if (filters.type) {
    conditions.push('type = ?')
    params.push(filters.type)
  }

  if (filters.category) {
    conditions.push('category = ?')
    params.push(filters.category)
  }

  if (filters.status) {
    conditions.push('status = ?')
    params.push(filters.status)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
  const stmt = db.prepare(`
    SELECT ${PUBLIC_ITEM_COLUMNS}
    FROM items
    ${whereClause}
    ORDER BY created_at DESC, id DESC
  `)

  return stmt.all(...params) as unknown as Item[]
}

export function findItemById(id: number): Item | null {
  const db = getDb()
  const stmt = db.prepare(`
    SELECT ${PUBLIC_ITEM_COLUMNS}
    FROM items
    WHERE id = ?
  `)

  const row = stmt.get(id) as unknown as Item | undefined
  return row ?? null
}

export function findItemByReferenceCode(referenceCode: string): Item | null {
  const db = getDb()
  const stmt = db.prepare(`
    SELECT ${PUBLIC_ITEM_COLUMNS}
    FROM items
    WHERE reference_code = ?
  `)

  const row = stmt.get(referenceCode) as unknown as Item | undefined
  return row ?? null
}

export function findItemByIdentifier(identifier: string | number): Item | null {
  if (typeof identifier === 'number' && Number.isInteger(identifier) && identifier > 0) {
    return findItemById(identifier)
  }

  const normalized = String(identifier).trim()
  if (/^\d+$/.test(normalized)) {
    const numericId = Number(normalized)
    if (Number.isSafeInteger(numericId) && numericId > 0) {
      return findItemById(numericId)
    }
  }

  return findItemByReferenceCode(normalized)
}

export function findItemRecordByIdentifier(identifier: string | number): ItemRecord | null {
  const db = getDb()
  const normalized = String(identifier).trim()

  if (typeof identifier === 'number' || /^\d+$/.test(normalized)) {
    const numericId = Number(normalized)
    if (Number.isSafeInteger(numericId) && numericId > 0) {
      const stmt = db.prepare(`
        SELECT ${PUBLIC_ITEM_COLUMNS}, manage_token_hash
        FROM items
        WHERE id = ?
      `)
      const row = stmt.get(numericId) as unknown as ItemRecord | undefined
      return row ?? null
    }
  }

  const stmt = db.prepare(`
    SELECT ${PUBLIC_ITEM_COLUMNS}, manage_token_hash
    FROM items
    WHERE reference_code = ?
  `)
  const row = stmt.get(normalized) as unknown as ItemRecord | undefined
  return row ?? null
}

export function existsByReferenceCode(referenceCode: string): boolean {
  const db = getDb()
  const stmt = db.prepare('SELECT 1 AS found FROM items WHERE reference_code = ? LIMIT 1')
  return stmt.get(referenceCode) !== undefined
}

export function updateItemStatus(id: number, status: ItemStatus, updatedAt: string): boolean {
  const db = getDb()
  const stmt = db.prepare(`
    UPDATE items
    SET status = ?, updated_at = ?
    WHERE id = ?
  `)

  const result = stmt.run(status, updatedAt, id)
  return Number(result.changes) > 0
}

export function getStats(): ItemStats {
  const db = getDb()
  const stmt = db.prepare(`
    SELECT
      COUNT(*) AS total,
      COALESCE(SUM(CASE WHEN type = 'lost' THEN 1 ELSE 0 END), 0) AS lost,
      COALESCE(SUM(CASE WHEN type = 'found' THEN 1 ELSE 0 END), 0) AS found,
      COALESCE(SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END), 0) AS resolved
    FROM items
  `)

  const row = stmt.get() as unknown as Record<string, number> | undefined
  return {
    total: Number(row?.total ?? 0),
    lost: Number(row?.lost ?? 0),
    found: Number(row?.found ?? 0),
    resolved: Number(row?.resolved ?? 0)
  }
}
