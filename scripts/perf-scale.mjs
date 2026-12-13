/**
 * Large-data performance audit.
 *
 *   npm run perf              # baseline/final numbers
 *   npm run perf -- --label before
 *
 * Builds an audit-only bundle (`vite build --mode audit`), which includes the
 * dev seed helper but is never produced by `npm run build`. Then it seeds the
 * big dataset (5k open tasks, 2k done, a year of habits/prayers/focus/money)
 * in headless Chrome and measures each screen from navigation until the DOM
 * has been quiet for 400 ms. Results are written to perf/<label>.json.
 */
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const root = process.cwd()
const port = 4175
const url = `http://127.0.0.1:${port}/`
const win = process.platform === 'win32'
const npm = win ? 'npm.cmd' : 'npm'
const npx = win ? 'npx.cmd' : 'npx'
const labelArg = process.argv.indexOf('--label')
const label = labelArg > 0 ? process.argv[labelArg + 1] : 'large-data'

function log(message) {
  console.log(`perf: ${message}`)
}

function buildAudit() {
  log('building audit bundle...')
  const build = spawnSync(npx, ['vite', 'build', '--mode', 'audit'], {
    cwd: root,
    stdio: 'ignore',
    shell: win
  })
  if (build.status !== 0) throw new Error('audit build failed')
}

const server = spawn(
  npx,
  ['vite', 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'],
  { cwd: root, stdio: 'ignore', shell: win }
)

async function waitForServer() {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {
      // keep waiting
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error('preview server did not start')
}

async function settle(page) {
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const main = document.querySelector('main')
        if (!main) return resolve()
        let timer = 0
        const done = () => {
          observer.disconnect()
          resolve()
        }
        const bump = () => {
          window.clearTimeout(timer)
          timer = window.setTimeout(done, 400)
        }
        const observer = new MutationObserver(bump)
        observer.observe(main, { childList: true, subtree: true, characterData: true })
        bump()
        window.setTimeout(done, 5_000)
      })
  )
}

async function dismissOverlays(page) {
  const tutorial = page.getByRole('dialog', { name: 'Tarteeb tutorial' })
  if (await tutorial.waitFor({ state: 'visible', timeout: 3_000 }).then(() => true).catch(() => false)) {
    const hinglish = tutorial.getByRole('button', { name: 'Hinglish' })
    if (await hinglish.isVisible().catch(() => false)) await hinglish.click()
    await tutorial.getByRole('button', { name: 'Skip', exact: true }).click()
    await tutorial.waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => {})
  }
  const whatsNew = page.getByRole('dialog', { name: 'Naya kya hai' })
  if (await whatsNew.waitFor({ state: 'visible', timeout: 1_000 }).then(() => true).catch(() => false)) {
    await page.keyboard.press('Escape')
    await whatsNew.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => {})
  }
}

async function visit(page, hash) {
  log(`visit ${hash}`)
  const started = Date.now()
  await page.evaluate((target) => {
    window.location.hash = target
  }, hash)
  await page
    .waitForFunction(() => document.querySelectorAll('main *').length > 50, null, { timeout: 20_000 })
    .catch(() => {})
  await settle(page)
  return Date.now() - started
}

async function run() {
  buildAudit()
  log('waiting for preview...')
  await waitForServer()
  log('preview is up')

  const browser = await chromium.launch({ channel: 'chrome' })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await context.newPage()
  page.setDefaultTimeout(30_000)

  const result = { at: new Date().toISOString(), seedMs: null, coldLoadMs: null, heapMb: null, screens: {} }

  function persist() {
    const outDir = join(root, 'perf')
    mkdirSync(outDir, { recursive: true })
    writeFileSync(join(outDir, `${label}.json`), `${JSON.stringify(result, null, 2)}\n`)
  }

  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await dismissOverlays(page)
  await page.waitForFunction(() => typeof window.__tarteebSeed === 'function')
  log('seeding...')
  const seedStarted = Date.now()
  await page.evaluate(() => window.__tarteebSeed())
  result.seedMs = Date.now() - seedStarted
  log(`seeded in ${result.seedMs} ms`)

  log('cold load...')
  const coldStarted = Date.now()
  await page.goto(url)
  await dismissOverlays(page)
  await page.getByLabel('Brain dump').first().waitFor({ state: 'visible', timeout: 30_000 })
  await settle(page)
  result.coldLoadMs = Date.now() - coldStarted
  result.heapMb = await page.evaluate(() => {
    const memory = performance.memory
    return memory ? Math.round(memory.usedJSHeapSize / (1024 * 1024)) : null
  })
  persist()

  const routes = [
    ['home', '#/'],
    ['later', '#/later'],
    ['done', '#/done'],
    ['money', '#/money'],
    ['week', '#/week'],
    ['insights', '#/insights'],
    ['timeline', '#/timeline']
  ]
  for (const [name, hash] of routes) {
    result.screens[name] = await visit(page, hash)
    if (name === 'later') result.renderedRows = { later: await page.locator('main li').count() }
    if (name === 'done') result.renderedRows = { ...result.renderedRows, done: await page.locator('main li').count() }
    persist()
  }

  await dismissOverlays(page)
  await page.getByRole('button', { name: 'Search' }).click()
  const searchStarted = Date.now()
  await page.getByPlaceholder(/search/i).fill('Task 1')
  await page
    .waitForFunction(() => document.querySelectorAll('[role="option"]').length > 0, null, { timeout: 10_000 })
    .catch(() => {})
  await settle(page)
  result.screens.search = Date.now() - searchStarted
  result.renderedRows = { ...result.renderedRows, search: await page.locator('[role="option"]').count() }
  persist()

  console.log('\nLarge-data run')
  console.log(`  seed:        ${result.seedMs} ms`)
  console.log(`  cold load:   ${result.coldLoadMs} ms  (heap ${result.heapMb ?? '?'} MB)`)
  for (const [name, value] of Object.entries(result.screens)) {
    console.log(`  ${name.padEnd(12)} ${String(value).padStart(5)} ms`)
  }
  console.log(`  rows: ${JSON.stringify(result.renderedRows)}`)
  console.log(`\nwrote perf/${label}.json`)

  await browser.close()
}

const hardStop = setTimeout(() => {
  console.error('perf: hard timeout after 12 minutes')
  server.kill()
  process.exit(1)
}, 720_000)

run()
  .then(() => clearTimeout(hardStop))
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => {
    server.kill()
  })
