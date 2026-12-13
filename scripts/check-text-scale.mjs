#!/usr/bin/env node
/**
 * Text resize check (WCAG 1.4.4): with the root font doubled to 200%, the first
 * screen of every route must still hold its text without clipping controls or
 * pushing the document sideways.
 *
 * Usage:
 *   npm run build
 *   npm run scale:check
 *   SCALE_URL=http://127.0.0.1:4178 npm run scale:check
 */
import { execFileSync, spawn } from 'node:child_process'
import { chromium } from 'playwright'

const baseUrl = process.env.SCALE_URL ?? 'http://127.0.0.1:4178'
const ownServer = !process.env.SCALE_URL
const ROUTES = [
  '',
  'later',
  'projects',
  'learning',
  'done',
  'focus',
  'namaz',
  'week',
  'academics',
  'accounts',
  'settings',
  'backup',
  'about',
  'money',
  'insights',
  'timeline',
  'refresh',
  'ramadan',
  'consistency',
  'eveningReview',
  'notes',
  'weeklyReview',
  'guitar'
]

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function waitForServer(url) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {
      // still starting
    }
    await sleep(500)
  }
  throw new Error(`Preview server did not start at ${url}`)
}

async function startServer() {
  const child = spawn(
    process.platform === 'win32' ? 'npm.cmd' : 'npm',
    ['run', 'preview', '--', '--port', '4178', '--host', '127.0.0.1'],
    { stdio: 'ignore', shell: process.platform === 'win32' }
  )
  await waitForServer(baseUrl)
  return child
}

function stopServer(child) {
  if (!child) return
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    } else {
      child.kill('SIGTERM')
    }
  } catch {
    // already stopped
  }
}

function scanInPage() {
  const describe = (element) => {
    const tag = element.tagName.toLowerCase()
    const label = element.textContent?.trim().replace(/\s+/g, ' ').slice(0, 40) ?? ''
    return `${tag}${label ? ` "${label}"` : ''}`
  }

  const inScroller = (element) => {
    for (let node = element.parentElement; node; node = node.parentElement) {
      const style = getComputedStyle(node)
      if (style.overflowX === 'auto' || style.overflowX === 'scroll') return true
    }
    return false
  }

  const problems = []
  const doc = document.documentElement
  if (doc.scrollWidth > window.innerWidth + 1) {
    problems.push(
      `document is ${doc.scrollWidth}px wide in a ${window.innerWidth}px viewport`
    )
    const widest = Array.from(document.querySelectorAll('body *'))
      .filter((element) => !(element instanceof SVGElement) && !element.closest('svg'))
      .filter((element) => !inScroller(element))
      .map((element) => ({ element, rect: element.getBoundingClientRect() }))
      .filter(({ rect }) => rect.right > window.innerWidth + 1 || rect.width > window.innerWidth + 1)
      .sort((a, b) => b.rect.right - a.rect.right)
      .slice(0, 4)
    for (const { element, rect } of widest) {
      const parent = element.parentElement
      problems.push(
        `  wide: ${element.tagName.toLowerCase()} right=${Math.round(rect.right)}px ${String(element.className).slice(0, 60)}` +
          (parent ? ` | parent: ${String(parent.className).slice(0, 60)}` : '')
      )
    }
    if (widest.length === 0) {
      const inScroll = Array.from(document.querySelectorAll('body *'))
        .filter((element) => !(element instanceof SVGElement) && !element.closest('svg'))
        .map((element) => ({ element, rect: element.getBoundingClientRect() }))
        .filter(({ rect }) => rect.right > window.innerWidth + 1)
        .sort((a, b) => b.rect.right - a.rect.right)
        .slice(0, 3)
      for (const { element, rect } of inScroll) {
        problems.push(
          `  wide-anywhere: ${element.tagName.toLowerCase()} right=${Math.round(rect.right)}px ${String(element.className).slice(0, 80)}`
        )
      }
      const scrollWide = Array.from(document.querySelectorAll('body *'))
        .filter((element) => !(element instanceof SVGElement) && !element.closest('svg'))
        .filter((element) => element.scrollWidth > window.innerWidth + 1)
        .sort((a, b) => b.scrollWidth - a.scrollWidth)
        .slice(0, 4)
      for (const element of scrollWide) {
        const rect = element.getBoundingClientRect()
        problems.push(
          `  scrollwide: ${element.tagName.toLowerCase()} scrollW=${element.scrollWidth} clientW=${element.clientWidth} right=${Math.round(rect.right)} overflowX=${getComputedStyle(element).overflowX} ${String(element.className).slice(0, 70)}`
        )
      }
    }
  }

  for (const element of Array.from(document.querySelectorAll('button, a[href], label, h1, h2, p'))) {
    if (element.closest('[aria-hidden="true"]')) continue
    const style = getComputedStyle(element)
    if (style.display === 'none' || style.visibility === 'hidden') continue
    if (inScroller(element)) continue
    const rect = element.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) continue
    // A control whose own text is cut off is unusable at large text.
    const clipped =
      element.scrollWidth > element.clientWidth + 2 && element.clientWidth > 0 &&
      style.overflowX !== 'visible'
    if (clipped) {
      problems.push(`clipped: ${describe(element)} (${element.scrollWidth}>${element.clientWidth}px)`)
      continue
    }
    if (rect.right > window.innerWidth + 1 || rect.left < -1) {
      problems.push(`off-screen: ${describe(element)}`)
    }
  }
  return problems
}

async function dismissWeeklyPicker(page) {
  // Monday picker can appear seconds after first paint (live queries);
  // "Skip this week" marks it skipped so it cannot reopen.
  if ((await page.evaluate(() => new Date().getDay()).catch(() => -1)) !== 1) return
  const picker = page.getByRole('dialog', { name: /hafte ka focus|week's focus/i })
  const shown = await picker
    .waitFor({ state: 'visible', timeout: 20_000 })
    .then(() => true)
    .catch(() => false)
  if (!shown) return
  const skip = picker.getByRole('button', { name: /Is hafte skip|Skip this week/i })
  if (await skip.isVisible().catch(() => false)) {
    await skip.click()
  } else {
    await page.keyboard.press('Escape')
  }
  await picker.waitFor({ state: 'hidden' }).catch(() => {})
}

async function dismissOnboarding(page) {
  const dialog = page.getByRole('dialog', { name: 'Tarteeb tutorial' })
  const shown = await dialog
    .waitFor({ state: 'visible', timeout: 4_000 })
    .then(() => true)
    .catch(() => false)
  if (!shown) return
  await dialog.getByRole('button', { name: 'Skip', exact: true }).click()
  await dialog.waitFor({ state: 'hidden' })
  await dismissWeeklyPicker(page)
}

async function main() {
  const server = ownServer ? await startServer() : null
  const browser = await chromium.launch({ channel: 'chrome' })
  let failures = 0
  let checked = 0

  try {
    const context = await browser.newContext({
      viewport: { width: 360, height: 740 },
      timezoneId: 'Asia/Kolkata',
      locale: 'en-IN',
      reducedMotion: 'reduce'
    })
    const page = await context.newPage()
    page.setDefaultTimeout(15_000)

    await page.goto(`${baseUrl}/`)
    await dismissOnboarding(page)
    await page.getByLabel('Brain dump').fill('Text scale check task')
    await page.getByLabel('Brain dump').press('Enter')

    for (const route of ROUTES) {
      await page.goto(`${baseUrl}/#/${route}`)
      await page.locator('main').waitFor({ state: 'visible' })
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%'
      })
      await page.waitForTimeout(350)
      const problems = await page.evaluate(scanInPage)
      checked += 1
      if (problems.length === 0) {
        console.log(`PASS /${route}`)
        continue
      }
      failures += problems.length
      console.log(`FAIL /${route} (${problems.length})`)
      for (const problem of problems.slice(0, 10)) console.log(`  ${problem}`)
      if (problems.length > 10) console.log(`  ... ${problems.length - 10} more`)
    }
  } finally {
    await browser.close()
    stopServer(server)
  }

  console.log(`\n${checked} routes checked at 200% text, ${failures} problem(s).`)
  if (failures > 0) process.exitCode = 1
}

await main()
