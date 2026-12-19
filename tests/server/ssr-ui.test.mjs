import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'

const testDbPath = path.join(os.tmpdir(), `findit-p5-ssr-${process.pid}.sqlite`)
let serverProcess = null
let baseUrl = ''

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer()
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address()
      const port = typeof addr === 'object' && addr ? addr.port : 4201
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
  throw new Error('Nitro server failed to start for SSR UI tests')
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
  assert.ok(fs.existsSync(serverEntry), 'Built server .output/server/index.mjs must exist')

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

describe('SSR UI, Localization, Palette & Brand Assets', () => {
  it('keeps ar.json and en.json keys in exact parity and avoids forbidden green palette tokens', () => {
    const ar = JSON.parse(fs.readFileSync(path.resolve('app/locales/ar.json'), 'utf8'))
    const en = JSON.parse(fs.readFileSync(path.resolve('app/locales/en.json'), 'utf8'))
    const flatKeys = (obj, prefix = '') =>
      Object.entries(obj).flatMap(([k, v]) =>
        typeof v === 'object' && v !== null
          ? flatKeys(v, prefix ? `${prefix}.${k}` : k)
          : [prefix ? `${prefix}.${k}` : k]
      )
    assert.deepEqual(flatKeys(ar).sort(), flatKeys(en).sort())

    const css = ['tokens.css', 'base.css', 'layout.css', 'components.css']
      .map((f) => fs.readFileSync(path.resolve('app/assets/css', f), 'utf8'))
      .join('\n')
    assert.equal(/mint|turquoise|\bgreen\b/i.test(css), false)
    for (const hex of ['#0B2D5B', '#3B82F6', '#93C5FD', '#E3F2FD', '#F8FBFF']) {
      assert.ok(css.includes(hex), `Missing winter palette color ${hex}`)
    }
  })

  it('renders /, /items/new, and /items/[id] in AR (RTL) and EN (LTR) without leaking manage_token', async () => {
    const createRes = await fetch(`${baseUrl}/api/items`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        type: 'lost',
        title: 'Winter Coat',
        category: 'other',
        description: 'Navy coat left in hall',
        location: 'Auditorium',
        event_date: '2026-12-19',
        reporter_name: 'Tariq',
        contact_info: '0508889999'
      })
    })
    assert.equal(createRes.status, 201)
    const created = await createRes.json()
    const ref = created.item.reference_code

    for (const [locale, dir, homeTitle, newTitle] of [
      ['ar', 'rtl', 'مرحباً بك في FindIt', 'نشر بلاغ جديد'],
      ['en', 'ltr', 'Welcome to FindIt', 'Submit a New Report']
    ]) {
      const headers = { cookie: `findit-locale=${locale}` }

      const homeHtml = await (await fetch(`${baseUrl}/`, { headers })).text()
      assert.ok(homeHtml.includes(`dir="${dir}"`) && homeHtml.includes(`lang="${locale}"`))
      assert.ok(homeHtml.includes(homeTitle))
      assert.ok(homeHtml.includes('Winter Coat'))
      assert.ok(homeHtml.includes(`href="/items/${ref}"`))
      assert.equal(homeHtml.includes(created.manage_token), false)

      const newHtml = await (await fetch(`${baseUrl}/items/new`, { headers })).text()
      assert.ok(newHtml.includes(`dir="${dir}"`) && newHtml.includes(`lang="${locale}"`))
      assert.ok(newHtml.includes(newTitle))

      const detailsHtml = await (await fetch(`${baseUrl}/items/${ref}`, { headers })).text()
      assert.ok(detailsHtml.includes(`dir="${dir}"`) && detailsHtml.includes(`lang="${locale}"`))
      assert.ok(detailsHtml.includes('Winter Coat'))
      assert.ok(detailsHtml.includes(ref))
      assert.equal(detailsHtml.includes(created.manage_token), false)
    }

    const notFoundRes = await fetch(`${baseUrl}/items/FND-UNKNOWN0`)
    assert.equal(notFoundRes.status, 404)
  })

  it('serves all three static brand SVG assets with HTTP 200', async () => {
    for (const asset of ['/brand/findit-logo.svg', '/brand/findit-mark.svg', '/favicon.svg']) {
      const res = await fetch(`${baseUrl}${asset}`)
      assert.equal(res.status, 200, `Expected 200 for ${asset}`)
    }
  })
})
