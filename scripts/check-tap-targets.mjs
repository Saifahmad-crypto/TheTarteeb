#!/usr/bin/env node
/**
 * Every visible control must be reachable with a thumb: at least 44×44 CSS
 * pixels (the project's own bar, above WCAG's 24px minimum).
 *
 * Usage:
 *   npm run build
 *   npm run tap:check
 *   TAP_URL=http://127.0.0.1:4177 npm run tap:check
 */
import { execFileSync, spawn } from 'node:child_process'
import { join } from 'node:path'
import { chromium } from 'playwright'

const baseUrl = process.env.TAP_URL ?? 'http://127.0.0.1:4177'
const ownServer = !process.env.TAP_URL
const MIN = 44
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
    ['run', 'preview', '--', '--port', '4177', '--host', '127.0.0.1'],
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

function scanInPage(min) {
  const selector = [
    'a[href]',
    'button',
    'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"])',
    'select',
    'textarea',
    'summary',
    '[role="button"]',
    '[role="tab"]',
    '[role="menuitem"]',
    '[role="option"]',
    '[role="switch"]',
    '[role="checkbox"]',
    '[role="radio"]',
    '[tabindex]:not([tabindex="-1"])'
  ].join(',')

  const describe = (element) => {
    const tag = element.tagName.toLowerCase()
    const label =
      element.getAttribute('aria-label') ??
      element.textContent?.trim().replace(/\s+/g, ' ').slice(0, 40) ??
      element.getAttribute('placeholder') ??
      ''
    return `${tag}${label ? ` "${label}"` : ''}`
  }

  const problems = []
  for (const element of Array.from(document.querySelectorAll(selector))) {
    if (element instanceof SVGElement) continue
    if (element.closest('[aria-hidden="true"]')) continue
    if (element.hasAttribute('data-dense-target')) continue
    if (element.matches(':disabled') || element.getAttribute('aria-disabled') === 'true') continue
    const style = getComputedStyle(element)
    if (style.display === 'none' || style.visibility === 'hidden') continue
    const rect = element.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) continue
    // Screen-reader-only links are not touch targets until focused.
    if (rect.width <= 1 || rect.height <= 1) continue
    const smallest = Math.min(rect.width, rect.height)
    if (smallest + 0.5 < min) {
      problems.push({
        control: describe(element),
        width: Math.round(rect.width),
        height: Math.round(rect.height)
      })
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
    await page.getByLabel('Brain dump').fill('Tap target check task')
    await page.getByLabel('Brain dump').press('Enter')

    for (const route of ROUTES) {
      await page.goto(`${baseUrl}/#/${route}`)
      await page.locator('main').waitFor({ state: 'visible' })
      await page.waitForTimeout(300)
      const problems = await page.evaluate(scanInPage, MIN)
      const dense = await page.locator('[data-dense-target]').count()
      checked += 1
      if (problems.length === 0) {
        console.log(`PASS /${route}${dense ? ` (${dense} dense cells exempt)` : ''}`)
        continue
      }
      failures += problems.length
      console.log(`FAIL /${route} (${problems.length})`)
      const seen = new Set()
      for (const problem of problems) {
        const key = `${problem.control}|${problem.width}x${problem.height}`
        if (seen.has(key)) continue
        seen.add(key)
        console.log(`  ${problem.width}×${problem.height} ${problem.control}`)
      }
    }
  } finally {
    await browser.close()
    stopServer(server)
  }

  console.log(`\n${checked} routes checked, ${failures} control(s) below ${MIN}px.`)
  if (failures > 0) process.exitCode = 1
}

await main()
