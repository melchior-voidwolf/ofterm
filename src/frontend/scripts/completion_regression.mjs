// Browser regression for issue #3: a zsh completion repaint must reach xterm
// as one write, not one write per ESC byte. Run against a backend serving the
// current build:
//
//   OFTERM_PROBE_URL=http://127.0.0.1:5122/ npm run test:completion
//
// The debug hook in TerminalView exposes the SessionClient on ?debug=1.
import { chromium } from '@playwright/test'

const url = process.env.OFTERM_PROBE_URL ?? 'http://127.0.0.1:5122/'
const prefix = process.env.OFTERM_PROBE_PREFIX ?? 'cd /usr/share/'
const maxWrites = Number(process.env.OFTERM_PROBE_MAX_WRITES ?? 8)
const maxBatches = Number(process.env.OFTERM_PROBE_MAX_BATCHES ?? 8)

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1280, height: 820 }, deviceScaleFactor: 1 })
const errors = []
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push('console: ' + msg.text())
})
page.on('pageerror', (err) => errors.push('pageerror: ' + err.message))

const failures = []
try {
  await page.goto(`${url}?debug=1&nogl=1`, { waitUntil: 'networkidle' })
  const password = page.locator('input[type=password]').first()
  if (await password.count()) {
    await password.fill('demo-password-123')
    await page.keyboard.press('Enter')
  }
  await page.waitForFunction(() => !!window.__ofterm?.terminal, null, { timeout: 10000 })
  await page.locator('.xterm-screen').first().click()
  await page.keyboard.type(prefix)
  await page.waitForTimeout(300)

  await page.evaluate(() => {
    window.__writes = []
    window.__mutations = []
    const terminal = window.__ofterm.terminal
    const write = terminal.write.bind(terminal)
    terminal.write = (data, callback) => {
      window.__writes.push(Math.round(performance.now()))
      return write(data, callback)
    }
    const rows = document.querySelector('.xterm-rows')
    if (rows) {
      new MutationObserver(() => window.__mutations.push(Math.round(performance.now()))).observe(rows, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
      })
    }
  })

  await page.keyboard.press('Tab')
  await page.waitForTimeout(150)
  await page.keyboard.press('Tab')
  await page.waitForTimeout(900)

  const writes = await page.evaluate(() => window.__writes ?? [])
  const mutations = await page.evaluate(() => window.__mutations ?? [])
  const batches = mutations.reduce((acc, at) => {
    if (!acc.length || at - acc[acc.length - 1] > 6) acc.push(at)
    return acc
  }, [])
  const screen = await page.locator('.xterm-rows').first().innerText()

  if (writes.length > maxWrites) {
    failures.push(`completion needed ${writes.length} terminal.write calls (limit ${maxWrites}) — ESC bytes are being split into separate writes`)
  }
  if (batches.length > maxBatches) {
    failures.push(`completion rendered in ${batches.length} separate frames (limit ${maxBatches}) — this is the visible "jumping"`)
  }
  const entries = screen.match(/(?:^|\s)[A-Za-z0-9._-]+\//g) ?? []
  if (entries.length < 3) {
    failures.push(`completion list did not render (found ${entries.length} directory entries) — the write-count assertion would be meaningless`)
  }
  if (errors.length) failures.push(`browser errors: ${errors.join('; ')}`)

  console.log(JSON.stringify({ prefix, writes: writes.length, renderFrames: batches.length, errors, failures }, null, 2))
} finally {
  await browser.close()
}

if (failures.length) process.exit(1)
