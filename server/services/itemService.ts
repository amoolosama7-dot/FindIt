import crypto from 'node:crypto'
import type {
  CreateItemInput,
  CreateItemResponse,
  Item,
  ItemDetails,
  ItemFilters,
  ItemStats,
  ItemStatus,
  UpdateItemStatusInput
} from '../../shared/types/item'
import { runInTransaction } from '../database/sqlite'
import {
  createItem as insertItem,
  existsByReferenceCode,
  findItemByIdentifier,
  findItemRecordByIdentifier,
  findItems,
  getStats,
  updateItemStatus
} from '../repositories/itemRepository'
import { createStatusHistory, findHistoryByItemId } from '../repositories/statusHistoryRepository'
import { createAppError } from '../utils/validation'

const REFERENCE_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const REFERENCE_SUFFIX_LENGTH = 8
const MAX_REFERENCE_GENERATION_ATTEMPTS = 10

const ALLOWED_STATUS_TRANSITIONS: Record<ItemStatus, readonly ItemStatus[]> = {
  open: ['in_progress', 'resolved', 'closed'],
  in_progress: ['open', 'resolved', 'closed'],
  resolved: [],
  closed: []
}

function verifyManageToken(submittedToken: string, storedHashHex: string): boolean {
  const submittedHash = crypto.createHash('sha256').update(submittedToken).digest()
  const storedHash = Buffer.from(storedHashHex, 'hex')

  if (submittedHash.length !== storedHash.length) {
    return false
  }

  return crypto.timingSafeEqual(submittedHash, storedHash)
}

function generateReferenceCode(): string {
  let suffix = ''
  for (let i = 0; i < REFERENCE_SUFFIX_LENGTH; i++) {
    suffix += REFERENCE_ALPHABET[crypto.randomInt(0, REFERENCE_ALPHABET.length)]
  }
  return `FND-${suffix}`
}

function generateUniqueReferenceCode(): string {
  for (let attempt = 0; attempt < MAX_REFERENCE_GENERATION_ATTEMPTS; attempt++) {
    const candidate = generateReferenceCode()
    if (!existsByReferenceCode(candidate)) {
      return candidate
    }
  }

  throw createAppError(
    500,
    'REFERENCE_GENERATION_FAILED',
    'Failed to generate a unique reference code'
  )
}

function generateManageToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(24).toString('base64url')
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex')
  return { rawToken, tokenHash }
}

export function createItemReport(input: CreateItemInput): CreateItemResponse {
  const { rawToken, tokenHash } = generateManageToken()
  const now = new Date().toISOString()

  const item = runInTransaction(() => {
    const referenceCode = generateUniqueReferenceCode()

    const createdItem = insertItem({
      reference_code: referenceCode,
      type: input.type,
      title: input.title,
      category: input.category,
      description: input.description,
      location: input.location,
      event_date: input.event_date,
      status: 'open',
      reporter_name: input.reporter_name,
      contact_info: input.contact_info,
      manage_token_hash: tokenHash,
      created_at: now,
      updated_at: now
    })

    createStatusHistory({
      item_id: createdItem.id,
      from_status: null,
      to_status: 'open',
      note: null,
      created_at: now
    })

    return createdItem
  })

  return {
    item,
    manage_token: rawToken
  }
}

export function listItems(filters: ItemFilters = {}): Item[] {
  return findItems(filters)
}

export function getItemDetails(identifier: string | number): ItemDetails {
  const item = findItemByIdentifier(identifier)
  if (!item) {
    throw createAppError(404, 'ITEM_NOT_FOUND', 'Item not found')
  }

  const history = findHistoryByItemId(item.id)
  return {
    item,
    history
  }
}

export function getItemStats(): ItemStats {
  return getStats()
}

export function updateItemReportStatus(
  identifier: string | number,
  input: UpdateItemStatusInput
): ItemDetails {
  const record = findItemRecordByIdentifier(identifier)
  if (!record) {
    throw createAppError(404, 'ITEM_NOT_FOUND', 'Item not found')
  }

  if (!verifyManageToken(input.manage_token, record.manage_token_hash)) {
    throw createAppError(403, 'INVALID_MANAGE_TOKEN', 'Invalid management token')
  }

  if (
    record.status === input.status ||
    !ALLOWED_STATUS_TRANSITIONS[record.status].includes(input.status)
  ) {
    throw createAppError(
      409,
      'INVALID_STATUS_TRANSITION',
      `Cannot transition item status from ${record.status} to ${input.status}`
    )
  }

  const now = new Date().toISOString()

  runInTransaction(() => {
    const updated = updateItemStatus(record.id, input.status, now)
    if (!updated) {
      throw createAppError(404, 'ITEM_NOT_FOUND', 'Item not found')
    }

    createStatusHistory({
      item_id: record.id,
      from_status: record.status,
      to_status: input.status,
      note: input.note ?? null,
      created_at: now
    })
  })

  return getItemDetails(record.id)
}
