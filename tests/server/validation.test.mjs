import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { createJiti } from 'jiti'

const jiti = createJiti(import.meta.url)
const validation = await jiti.import(
  pathToFileURL(path.resolve('server/utils/validation.ts')).href
)

describe('Validation (server/utils/validation.ts)', () => {
  const validPayload = {
    type: 'lost',
    title: '  Silver Laptop  ',
    category: 'electronics',
    description: '  MacBook Pro 14 in black sleeve  ',
    location: '  Library Floor 2  ',
    event_date: '2026-12-19',
    reporter_name: '  Ahmad  ',
    contact_info: '  ahmad@example.com  '
  }

  it('accepts valid create payload and trims whitespace', () => {
    const result = validation.validateCreateItemInput(validPayload)
    assert.deepEqual(result, {
      type: 'lost',
      title: 'Silver Laptop',
      category: 'electronics',
      description: 'MacBook Pro 14 in black sleeve',
      location: 'Library Floor 2',
      event_date: '2026-12-19',
      reporter_name: 'Ahmad',
      contact_info: 'ahmad@example.com'
    })
  })

  it('rejects missing or whitespace-only required fields with 400', () => {
    for (const field of [
      'type',
      'title',
      'category',
      'description',
      'location',
      'event_date',
      'reporter_name',
      'contact_info'
    ]) {
      const payload = { ...validPayload, [field]: '   ' }
      assert.throws(
        () => validation.validateCreateItemInput(payload),
        (err) => err.statusCode === 400 && err.data?.code === 'VALIDATION_ERROR' && field in err.data.fields
      )
    }
  })

  it('enforces field length limits for title (120), description (2000), location (150)', () => {
    assert.throws(
      () => validation.validateCreateItemInput({ ...validPayload, title: 'a'.repeat(121) }),
      (err) => err.statusCode === 400 && 'title' in err.data.fields
    )
    assert.throws(
      () => validation.validateCreateItemInput({ ...validPayload, description: 'd'.repeat(2001) }),
      (err) => err.statusCode === 400 && 'description' in err.data.fields
    )
    assert.throws(
      () => validation.validateCreateItemInput({ ...validPayload, location: 'l'.repeat(151) }),
      (err) => err.statusCode === 400 && 'location' in err.data.fields
    )
  })

  it('validates real calendar dates in YYYY-MM-DD format', () => {
    const leapOk = validation.validateCreateItemInput({ ...validPayload, event_date: '2024-02-29' })
    assert.equal(leapOk.event_date, '2024-02-29')

    for (const badDate of ['2025-02-29', '2026-04-31', '2026-13-01', '19-12-2026', '2026/12/19']) {
      assert.throws(
        () => validation.validateCreateItemInput({ ...validPayload, event_date: badDate }),
        (err) => err.statusCode === 400 && 'event_date' in err.data.fields
      )
    }
  })

  it('validates allowed and disallowed types, categories, and filters', () => {
    const filters = validation.validateItemFilters({
      q: '  keys ',
      type: 'found',
      category: 'keys',
      status: 'in_progress'
    })
    assert.deepEqual(filters, {
      q: 'keys',
      type: 'found',
      category: 'keys',
      status: 'in_progress'
    })

    for (const badQuery of [
      { type: 'stolen' },
      { category: 'vehicles' },
      { status: 'archived' },
      { q: ['a', 'b'] }
    ]) {
      assert.throws(
        () => validation.validateItemFilters(badQuery),
        (err) => err.statusCode === 400 && err.data?.code === 'VALIDATION_ERROR'
      )
    }
  })

  it('validates numeric id and reference_code identifiers', () => {
    assert.equal(validation.validateItemIdentifier('15'), 15)
    assert.equal(validation.validateItemIdentifier(15), 15)
    assert.equal(validation.validateItemIdentifier(' FND-12AB34CD '), 'FND-12AB34CD')
    assert.equal(validation.validateItemIdentifier('FND-1001'), 'FND-1001')

    for (const badId of ['0', '-1', '-5', 0, -1, '   ', null]) {
      assert.throws(
        () => validation.validateItemIdentifier(badId),
        (err) => err.statusCode === 400 && err.data?.code === 'VALIDATION_ERROR'
      )
    }
  })

  it('validates status update payload, optional note (null when empty), and note max length (500)', () => {
    const withEmptyNote = validation.validateUpdateItemStatusInput({
      status: 'resolved',
      manage_token: '  secret-token  ',
      note: '   '
    })
    assert.deepEqual(withEmptyNote, {
      status: 'resolved',
      manage_token: 'secret-token',
      note: null
    })

    const withoutNote = validation.validateUpdateItemStatusInput({
      status: 'closed',
      manage_token: 'secret-token'
    })
    assert.equal(withoutNote.note, null)

    assert.throws(
      () => validation.validateUpdateItemStatusInput({ status: 'open', manage_token: '' }),
      (err) => err.statusCode === 400 && 'manage_token' in err.data.fields
    )
    assert.throws(
      () =>
        validation.validateUpdateItemStatusInput({
          status: 'open',
          manage_token: 'tok',
          note: 'n'.repeat(501)
        }),
      (err) => err.statusCode === 400 && 'note' in err.data.fields
    )
  })
})
