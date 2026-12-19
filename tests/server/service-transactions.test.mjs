import { after, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { createJiti } from 'jiti'

const testDbPath = path.join(os.tmpdir(), `findit-p5-service-${process.pid}.sqlite`)
process.env.FINDIT_DB_PATH = testDbPath

const jiti = createJiti(import.meta.url)
const sqlite = await jiti.import(pathToFileURL(path.resolve('server/database/sqlite.ts')).href)
const itemRepo = await jiti.import(
  pathToFileURL(path.resolve('server/repositories/itemRepository.ts')).href
)
const historyRepo = await jiti.import(
  pathToFileURL(path.resolve('server/repositories/statusHistoryRepository.ts')).href
)
const itemService = await jiti.import(
  pathToFileURL(path.resolve('server/services/itemService.ts')).href
)

function cleanupDbFiles() {
  sqlite.closeDb()
  for (const ext of ['', '-wal', '-shm']) {
    if (fs.existsSync(testDbPath + ext)) {
      fs.rmSync(testDbPath + ext, { force: true })
    }
  }
}

beforeEach(() => {
  cleanupDbFiles()
  sqlite.getDb()
})

after(() => {
  cleanupDbFiles()
})

const sampleInput = {
  type: 'lost',
  title: 'Leather Wallet',
  category: 'wallets',
  description: 'Dark brown wallet',
  location: 'Main Library',
  event_date: '2026-12-19',
  reporter_name: 'Omar',
  contact_info: '0500001111'
}

describe('ItemService Security, Transitions & Transactions', () => {
  it('generates FND-XXXXXXXX, stores SHA-256 hash only, and creates initial status_history atomically', () => {
    const created = itemService.createItemReport(sampleInput)

    assert.match(created.item.reference_code, /^FND-[A-Z0-9]{8}$/)
    assert.equal(created.item.status, 'open')
    assert.ok(created.manage_token.length >= 32)
    assert.equal('manage_token_hash' in created.item, false)

    const dbRecord = itemRepo.findItemRecordByIdentifier(created.item.id)
    const expectedHash = crypto.createHash('sha256').update(created.manage_token).digest('hex')
    assert.equal(dbRecord.manage_token_hash, expectedHash)
    assert.notEqual(dbRecord.manage_token_hash, created.manage_token)

    const details = itemService.getItemDetails(created.item.reference_code)
    assert.equal(details.history.length, 1)
    assert.equal(details.history[0].from_status, null)
    assert.equal(details.history[0].to_status, 'open')
    assert.equal('manage_token' in details.item, false)
    assert.equal('manage_token_hash' in details.item, false)
  })

  it('enforces all ADR-005 status transitions and rejects wrong token with 403', () => {
    const a = itemService.createItemReport(sampleInput)
    const b = itemService.createItemReport({ ...sampleInput, type: 'found', title: 'Keys' })

    // Wrong token -> 403
    assert.throws(
      () =>
        itemService.updateItemReportStatus(a.item.id, {
          status: 'in_progress',
          manage_token: 'wrong-token',
          note: null
        }),
      (err) => err.statusCode === 403
    )

    // open -> open (same status) -> 409
    assert.throws(
      () =>
        itemService.updateItemReportStatus(a.item.id, {
          status: 'open',
          manage_token: a.manage_token,
          note: null
        }),
      (err) => err.statusCode === 409
    )

    // open -> in_progress -> open -> resolved
    const s1 = itemService.updateItemReportStatus(a.item.id, {
      status: 'in_progress',
      manage_token: a.manage_token,
      note: 'Checking match'
    })
    assert.equal(s1.item.status, 'in_progress')

    const s2 = itemService.updateItemReportStatus(a.item.reference_code, {
      status: 'open',
      manage_token: a.manage_token,
      note: null
    })
    assert.equal(s2.item.status, 'open')

    const s3 = itemService.updateItemReportStatus(a.item.reference_code, {
      status: 'resolved',
      manage_token: a.manage_token,
      note: 'Returned'
    })
    assert.equal(s3.item.status, 'resolved')
    assert.equal(s3.history.length, 4)

    // resolved is final
    for (const next of ['open', 'in_progress', 'resolved', 'closed']) {
      assert.throws(
        () =>
          itemService.updateItemReportStatus(a.item.id, {
            status: next,
            manage_token: a.manage_token,
            note: null
          }),
        (err) => err.statusCode === 409
      )
    }

    // open -> closed (final)
    const closed = itemService.updateItemReportStatus(b.item.id, {
      status: 'closed',
      manage_token: b.manage_token,
      note: null
    })
    assert.equal(closed.item.status, 'closed')
    for (const next of ['open', 'in_progress', 'resolved', 'closed']) {
      assert.throws(
        () =>
          itemService.updateItemReportStatus(b.item.id, {
            status: next,
            manage_token: b.manage_token,
            note: null
          }),
        (err) => err.statusCode === 409
      )
    }
  })

  it('rolls back item creation when status_history insert fails inside transaction', () => {
    const db = sqlite.getDb()
    db.exec(
      "CREATE TRIGGER fail_create_history BEFORE INSERT ON status_history BEGIN SELECT RAISE(ABORT, 'Simulated create history failure'); END;"
    )

    assert.throws(() => itemService.createItemReport(sampleInput), /Simulated create history failure/)
    db.exec('DROP TRIGGER fail_create_history;')

    assert.equal(itemRepo.findItems().length, 0)
    assert.deepEqual(itemService.getItemStats(), { total: 0, lost: 0, found: 0, resolved: 0 })
  })

  it('rolls back status update when status_history insert fails inside transaction', () => {
    const created = itemService.createItemReport(sampleInput)
    const db = sqlite.getDb()
    db.exec(
      "CREATE TRIGGER fail_update_history BEFORE INSERT ON status_history BEGIN SELECT RAISE(ABORT, 'Simulated update history failure'); END;"
    )

    assert.throws(
      () =>
        itemService.updateItemReportStatus(created.item.id, {
          status: 'in_progress',
          manage_token: created.manage_token,
          note: 'Should roll back'
        }),
      /Simulated update history failure/
    )
    db.exec('DROP TRIGGER fail_update_history;')

    const after = itemService.getItemDetails(created.item.id)
    assert.equal(after.item.status, 'open')
    assert.equal(after.history.length, 1)
    assert.equal(historyRepo.findHistoryByItemId(created.item.id).length, 1)
  })
})
