import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'

const testDbPath = path.join(os.tmpdir(), `findit-p5-http-${process.pid}.sqlite`)
let serverProcess = null
let baseUrl = ''

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer()
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address()
      const port = typeof addr === 'object' && addr ? addr.port : 4199
      srv.close((err) => (err ? reject(err) : resolve(port)))
    })
    srv.on('error', reject)
  })
}

async function waitForServer(url) {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${url}/api/stats`)
      if (res.ok) return
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('Nitro server failed to start for HTTP API tests')
}

function cleanupDbFiles() {
  for (const ext of ['', '-wal', '-shm']) {
    if (fs.existsSync(testDbPath + ext)) {
      try {
        fs.rmSync(testDbPath + ext, { force: true })
      } catch {
        // ignore lock cleanup
      }
    }
  }
}

before(async () => {
  cleanupDbFiles()
  const serverEntry = path.resolve('.output/server/index.mjs')
  assert.ok(fs.existsSync(serverEntry), 'Built server .output/server/index.mjs must exist (run npm run build first)')

  const port = await getFreePort()
  baseUrl = `http://127.0.0.1:${port}`

  serverProcess = spawn('node', [serverEntry], {
    env: {
      ...process.env,
      PORT: String(port),
      HOST: '127.0.0.1',
      FINDIT_DB_PATH: testDbPath
    },
    stdio: ['ignore', 'pipe', 'pipe']
  })

  await waitForServer(baseUrl)
})

after(async () => {
  if (serverProcess) {
    serverProcess.kill()
    await new Promise((r) => setTimeout(r, 300))
  }
  cleanupDbFiles()
})

describe('HTTP API Endpoints (.output/server/index.mjs)', () => {
  let lostCreated
  let foundCreated

  it('POST /api/items returns 400 on invalid input and 201 with one-time manage_token on valid input', async () => {
    const badRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ type: 'lost', title: '' })
    })
    assert.equal(badRes.status, 400)

    const lostRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        type: 'lost',
        title: 'Silver House Keys',
        category: 'keys',
        description: 'Keychain with 3 keys',
        location: 'Central Library',
        event_date: '2026-12-18',
        reporter_name: 'Ali',
        contact_info: '0501112222'
      })
    })
    assert.equal(lostRes.status, 201)
    lostCreated = await lostRes.json()
    assert.match(lostCreated.item.reference_code, /^FND-[A-Z0-9]{8}$/)
    assert.ok(lostCreated.manage_token)
    assert.equal('manage_token_hash' in lostCreated.item, false)

    const foundRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        type: 'found',
        title: 'Black Wallet',
        category: 'wallets',
        description: 'Found near main gate',
        location: 'Main Gate',
        event_date: '2026-12-19',
        reporter_name: 'Sara',
        contact_info: 'sara@example.com'
      })
    })
    assert.equal(foundRes.status, 201)
    foundCreated = await foundRes.json()
  })

  it('GET /api/items supports q, type, category, status independently and combined, and rejects invalid filters with 400', async () => {
    const allRes = await fetch(`${baseUrl}/api/items`)
    assert.equal(allRes.status, 200)
    const allBody = await allRes.json()
    assert.equal(allBody.items.length, 2)
    for (const item of allBody.items) {
      assert.equal('manage_token' in item, false)
      assert.equal('manage_token_hash' in item, false)
    }

    const byQ = await fetch(`${baseUrl}/api/items?q=Library`)
    assert.equal((await byQ.json()).items.length, 1)

    const byType = await fetch(`${baseUrl}/api/items?type=found`)
    assert.equal((await byType.json()).items.length, 1)

    const byCategory = await fetch(`${baseUrl}/api/items?category=keys`)
    assert.equal((await byCategory.json()).items.length, 1)

    const byStatus = await fetch(`${baseUrl}/api/items?status=open`)
    assert.equal((await byStatus.json()).items.length, 2)

    const combined = await fetch(
      `${baseUrl}/api/items?q=Silver&type=lost&category=keys&status=open`
    )
    assert.equal((await combined.json()).items.length, 1)

    const invalidCat = await fetch(`${baseUrl}/api/items?category=invalid_cat`)
    assert.equal(invalidCat.status, 400)
  })

  it('GET /api/items/[id] supports numeric id and reference_code, returns 404 when missing, and never leaks secrets', async () => {
    const byId = await fetch(`${baseUrl}/api/items/${lostCreated.item.id}`)
    assert.equal(byId.status, 200)
    const byIdBody = await byId.json()
    assert.equal(byIdBody.item.reference_code, lostCreated.item.reference_code)
    assert.equal(byIdBody.history.length, 1)
    assert.equal('manage_token' in byIdBody.item, false)
    assert.equal('manage_token_hash' in byIdBody.item, false)

    const byRef = await fetch(`${baseUrl}/api/items/${foundCreated.item.reference_code}`)
    assert.equal(byRef.status, 200)

    const missing = await fetch(`${baseUrl}/api/items/FND-NOTFOUND`)
    assert.equal(missing.status, 404)
  })

  it('PATCH /api/items/[id]/status enforces token auth (400/403), 404, ADR-005 transitions (409), and updates stats', async () => {
    const missingTok = await fetch(`${baseUrl}/api/items/${lostCreated.item.id}/status`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'in_progress', manage_token: '' })
    })
    assert.equal(missingTok.status, 400)

    const wrongTok = await fetch(`${baseUrl}/api/items/${lostCreated.item.id}/status`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'in_progress', manage_token: 'wrong' })
    })
    assert.equal(wrongTok.status, 403)

    const missingItem = await fetch(`${baseUrl}/api/items/FND-MISSING1/status`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'in_progress', manage_token: lostCreated.manage_token })
    })
    assert.equal(missingItem.status, 404)

    const okUpdate = await fetch(`${baseUrl}/api/items/${lostCreated.item.reference_code}/status`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        status: 'resolved',
        manage_token: lostCreated.manage_token,
        note: 'Returned to owner'
      })
    })
    assert.equal(okUpdate.status, 200)
    const okBody = await okUpdate.json()
    assert.equal(okBody.item.status, 'resolved')
    assert.equal(okBody.history.length, 2)
    assert.equal(okBody.history[1].note, 'Returned to owner')

    const conflictUpdate = await fetch(`${baseUrl}/api/items/${lostCreated.item.id}/status`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'open', manage_token: lostCreated.manage_token })
    })
    assert.equal(conflictUpdate.status, 409)

    const statsRes = await fetch(`${baseUrl}/api/stats`)
    assert.equal(statsRes.status, 200)
    assert.deepEqual(await statsRes.json(), {
      total: 2,
      lost: 1,
      found: 1,
      resolved: 1
    })
  })
})
