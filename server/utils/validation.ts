import { createError } from 'h3'
import {
  ITEM_CATEGORIES,
  ITEM_STATUSES,
  ITEM_TYPES,
  type CreateItemInput,
  type ItemCategory,
  type ItemFilters,
  type ItemStatus,
  type ItemType,
  type UpdateItemStatusInput
} from '../../shared/types/item'

export const FIELD_LIMITS = {
  titleMax: 120,
  descriptionMax: 2000,
  locationMax: 150,
  noteMax: 500
} as const

type ValidationErrors = Record<string, string>

export function createAppError(
  statusCode: number,
  code: string,
  message: string,
  fields?: ValidationErrors
) {
  return createError({
    statusCode,
    statusMessage: message,
    data: {
      code,
      message,
      ...(fields ? { fields } : {})
    }
  })
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function validateRequiredText(
  value: unknown,
  field: string,
  errors: ValidationErrors,
  maxLength?: number
): string {
  if (typeof value !== 'string') {
    errors[field] = `${field} must be a non-empty string`
    return ''
  }

  const trimmed = value.trim()
  if (!trimmed) {
    errors[field] = `${field} is required`
    return ''
  }

  if (maxLength !== undefined && trimmed.length > maxLength) {
    errors[field] = `${field} must not exceed ${maxLength} characters`
    return ''
  }

  return trimmed
}

function isValidCalendarDate(dateStr: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr)
  if (!match) {
    return false
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false
  }

  const utcDate = new Date(Date.UTC(year, month - 1, day))
  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  )
}

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
}

export function validateCreateItemInput(body: unknown): CreateItemInput {
  if (!isPlainObject(body)) {
    throw createAppError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object')
  }

  const errors: ValidationErrors = {}

  if (!isOneOf(body.type, ITEM_TYPES)) {
    errors.type = `type must be one of: ${ITEM_TYPES.join(', ')}`
  }

  if (!isOneOf(body.category, ITEM_CATEGORIES)) {
    errors.category = `category must be one of: ${ITEM_CATEGORIES.join(', ')}`
  }

  const title = validateRequiredText(body.title, 'title', errors, FIELD_LIMITS.titleMax)
  const description = validateRequiredText(
    body.description,
    'description',
    errors,
    FIELD_LIMITS.descriptionMax
  )
  const location = validateRequiredText(body.location, 'location', errors, FIELD_LIMITS.locationMax)
  const reporter_name = validateRequiredText(body.reporter_name, 'reporter_name', errors)
  const contact_info = validateRequiredText(body.contact_info, 'contact_info', errors)

  let event_date = ''
  if (typeof body.event_date !== 'string' || !body.event_date.trim()) {
    errors.event_date = 'event_date is required'
  } else {
    const trimmedDate = body.event_date.trim()
    if (!isValidCalendarDate(trimmedDate)) {
      errors.event_date = 'event_date must be a valid calendar date in YYYY-MM-DD format'
    } else {
      event_date = trimmedDate
    }
  }

  if (Object.keys(errors).length > 0) {
    throw createAppError(400, 'VALIDATION_ERROR', 'Invalid item payload', errors)
  }

  return {
    type: body.type as ItemType,
    title,
    category: body.category as ItemCategory,
    description,
    location,
    event_date,
    reporter_name,
    contact_info
  }
}

export function validateItemFilters(query: unknown): ItemFilters {
  if (!isPlainObject(query)) {
    throw createAppError(400, 'VALIDATION_ERROR', 'Invalid query parameters')
  }

  const errors: ValidationErrors = {}
  const filters: ItemFilters = {}

  if (query.q !== undefined) {
    if (typeof query.q !== 'string') {
      errors.q = 'q must be a string'
    } else {
      const trimmed = query.q.trim()
      if (trimmed) {
        filters.q = trimmed
      }
    }
  }

  if (query.type !== undefined && query.type !== '') {
    if (!isOneOf(query.type, ITEM_TYPES)) {
      errors.type = `type must be one of: ${ITEM_TYPES.join(', ')}`
    } else {
      filters.type = query.type
    }
  }

  if (query.category !== undefined && query.category !== '') {
    if (!isOneOf(query.category, ITEM_CATEGORIES)) {
      errors.category = `category must be one of: ${ITEM_CATEGORIES.join(', ')}`
    } else {
      filters.category = query.category
    }
  }

  if (query.status !== undefined && query.status !== '') {
    if (!isOneOf(query.status, ITEM_STATUSES)) {
      errors.status = `status must be one of: ${ITEM_STATUSES.join(', ')}`
    } else {
      filters.status = query.status
    }
  }

  if (Object.keys(errors).length > 0) {
    throw createAppError(400, 'VALIDATION_ERROR', 'Invalid filter parameters', errors)
  }

  return filters
}

export function validateItemIdentifier(identifier: unknown): string | number {
  if (typeof identifier === 'number') {
    if (!Number.isSafeInteger(identifier) || identifier <= 0) {
      throw createAppError(400, 'VALIDATION_ERROR', 'Invalid item identifier', {
        id: 'id must be a positive integer or valid reference code'
      })
    }
    return identifier
  }

  if (typeof identifier !== 'string') {
    throw createAppError(400, 'VALIDATION_ERROR', 'Item identifier is required', {
      id: 'id is required'
    })
  }

  const trimmed = identifier.trim()
  if (!trimmed) {
    throw createAppError(400, 'VALIDATION_ERROR', 'Item identifier is required', {
      id: 'id is required'
    })
  }

  if (/^-?\d+$/.test(trimmed)) {
    const numericId = Number(trimmed)
    if (!Number.isSafeInteger(numericId) || numericId <= 0) {
      throw createAppError(400, 'VALIDATION_ERROR', 'Invalid item identifier', {
        id: 'id must be a positive integer'
      })
    }
    return numericId
  }

  return trimmed
}

export function validateUpdateItemStatusInput(body: unknown): UpdateItemStatusInput {
  if (!isPlainObject(body)) {
    throw createAppError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object')
  }

  const errors: ValidationErrors = {}

  if (!isOneOf(body.status, ITEM_STATUSES)) {
    errors.status = `status must be one of: ${ITEM_STATUSES.join(', ')}`
  }

  const manage_token = validateRequiredText(body.manage_token, 'manage_token', errors)

  let note: string | null = null
  if (body.note !== undefined && body.note !== null) {
    if (typeof body.note !== 'string') {
      errors.note = 'note must be a string'
    } else {
      const trimmedNote = body.note.trim()
      if (trimmedNote.length > FIELD_LIMITS.noteMax) {
        errors.note = `note must not exceed ${FIELD_LIMITS.noteMax} characters`
      } else if (trimmedNote.length > 0) {
        note = trimmedNote
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    throw createAppError(400, 'VALIDATION_ERROR', 'Invalid status update payload', errors)
  }

  return {
    status: body.status as ItemStatus,
    manage_token,
    note
  }
}
