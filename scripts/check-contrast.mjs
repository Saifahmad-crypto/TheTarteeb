#!/usr/bin/env node
/**
 * Renders the app in dark mode and checks every visible text/placeholder pair
 * against WCAG AA. Alpha backgrounds are composited; text over images is
 * skipped because the effective colour cannot be determined automatically.
 *
 * Usage:
 *   npm run build
 *   npm run contrast:check
 *   CONTRAST_URL=http://127.0.0.1:4173 npm run contrast:check
 */
import { execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const baseUrl = process.env.CONTRAST_URL ?? 'http://127.0.0.1:4176'
const ownServer = !process.env.CONTRAST_URL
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
      // server still starting
    }
    await sleep(500)
  }
  throw new Error(`Preview server did not start at ${url}`)
}

async function startServer() {
  const child = spawn(
    process.platform === 'win32' ? 'npm.cmd' : 'npm',
    ['run', 'preview', '--', '--port', '4176', '--host', '127.0.0.1'],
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
  const parse = (value) => {
    const match = String(value).match(/rgba?\(([^)]+)\)/)
    if (!match) return null
    const parts = match[1]
      .split(/[,/\s]+/)
      .filter(Boolean)
      .map(Number)
    if (parts.length < 3 || parts.some((part) => Number.isNaN(part))) return null
    return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 }
  }

  const blend = (fg, bg) => ({
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
    a: 1
  })

  const channel = (value) => {
    const c = value / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }

  const luminance = (color) =>
    0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b)

  const contrast = (a, b) => {
    const la = luminance(a)
    const lb = luminance(b)
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
  }

  const backgroundFor = (element) => {
    const chain = []
    let base = { r: 255, g: 255, b: 255, a: 1 }
    for (let node = element; node && node.nodeType === 1; node = node.parentElement) {
      const style = getComputedStyle(node)
      if (style.backgroundImage !== 'none') return null
      const color = parse(style.backgroundColor)
      if (color && color.a > 0) chain.push(color)
      if (color && color.a === 1) {
        base = color
        chain.pop()
        break
      }
    }
    let result = base
    for (let index = chain.length - 1; index >= 0; index -= 1) {
      result = blend(chain[index], result)
    }
    return result
  }

  const opacityFor = (element) => {
    let value = 1
    for (let node = element; node && node.nodeType === 1; node = node.parentElement) {
      value *= Number(getComputedStyle(node).opacity) || 1
    }
    return value
  }

  const selectorFor = (element) => {
    if (!(element instanceof Element)) return '?'
    const tag = element.tagName.toLowerCase()
    const raw = typeof element.className === 'string' ? element.className : ''
    const classes = raw
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 3)
      .map((name) => `.${name}`)
      .join('')
    return `${tag}${classes}`
  }

  const textPairs = []
  const seen = new Set()
  const elements = Array.from(document.body.querySelectorAll('*'))

  for (const element of elements) {
    if (!(element instanceof HTMLElement) && !(element instanceof SVGElement)) continue
    if (['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(element.tagName)) continue
    const hasDirectText = Array.from(element.childNodes).some(
      (node) => node.nodeType === 3 && node.textContent.trim().length > 0
    )
    if (!hasDirectText) continue

    const rect = element.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) continue

    const style = getComputedStyle(element)
    if (style.visibility === 'hidden' || style.display === 'none') continue

    const text = element.textContent.trim().replace(/\s+/g, ' ').slice(0, 48)
    if (!text) continue
    // Decorative separators (slashes, middots, dashes) are not readable text.
    if (/^[\s/·|–—-]+$/.test(text)) continue

    const background = backgroundFor(element)
    if (!background) continue

    const foreground = parse(style.color)
    if (!foreground) continue

    const opacity = opacityFor(element)
    const effectiveForeground = blend(
      { ...foreground, a: foreground.a * opacity },
      background
    )
    const size = Number.parseFloat(style.fontSize) || 16
    const weight = Number.parseInt(style.fontWeight, 10) || 400
    const large = size >= 24 || (size >= 18.66 && weight >= 700)
    const required = large ? 3 : 4.5
    const ratio = contrast(effectiveForeground, background)
    const disabled =
      element.matches(':disabled') ||
      element.closest('[aria-disabled="true"]') != null ||
      element.closest('[disabled]') != null

    const key = `${style.color}|${JSON.stringify(background)}|${size}|${weight}|${disabled}`
    if (seen.has(key)) continue
    seen.add(key)
    textPairs.push({
      kind: 'text',
      text,
      selector: selectorFor(element),
      ratio: Number(ratio.toFixed(2)),
      required,
      size,
      weight,
      disabled,
      foreground: style.color,
      background: `rgb(${Math.round(background.r)} ${Math.round(background.g)} ${Math.round(background.b)})`
    })
  }

  for (const element of Array.from(document.querySelectorAll('input, textarea, select'))) {
    const placeholder = element.getAttribute('placeholder')
    if (!placeholder) continue
    const rect = element.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) continue
    const background = backgroundFor(element)
    if (!background) continue
    const placeholderColor = parse(getComputedStyle(element, '::placeholder').color)
    if (!placeholderColor) continue
    const opacity = opacityFor(element)
    const effective = blend({ ...placeholderColor, a: placeholderColor.a * opacity }, background)
    const ratio = contrast(effective, background)
    textPairs.push({
      kind: 'placeholder',
      text: placeholder.slice(0, 48),
      selector: selectorFor(element),
      ratio: Number(ratio.toFixed(2)),
      required: 4.5,
      size: Number.parseFloat(getComputedStyle(element).fontSize) || 16,
      weight: 400,
      disabled: false,
      foreground: getComputedStyle(element, '::placeholder').color,
      background: `rgb(${Math.round(background.r)} ${Math.round(background.g)} ${Math.round(background.b)})`
    })
  }

  const failures = textPairs.filter((pair) => pair.ratio + 0.01 < pair.required)
  const disabledFailures = failures.filter((pair) => pair.disabled)
  return {
    checked: textPairs.length,
    failures: failures.filter((pair) => !pair.disabled),
    disabledFailures
  }
}

async function scan(page, label, report) {
  await page.waitForTimeout(250)
  const result = await page.evaluate(scanInPage)
  report.push({ label, ...result })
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

async function dismissOnboarding(page, report) {
  const dialog = page.getByRole('dialog', { name: 'Tarteeb tutorial' })
  const shown = await dialog
    .waitFor({ state: 'visible', timeout: 4_000 })
    .then(() => true)
    .catch(() => false)
  if (!shown) return
  await scan(page, 'onboarding', report)
  const english = dialog.getByRole('button', { name: /^English/ })
  if (await english.isVisible().catch(() => false)) await english.click()
  const everything = dialog.getByRole('button', { name: /^Everything/ })
  if (await everything.isVisible().catch(() => false)) await everything.click()
  await dialog.getByRole('button', { name: 'Skip', exact: true }).click()
  await dialog.waitFor({ state: 'hidden' })
  await dismissWeeklyPicker(page)
}

async function main() {
  const server = ownServer ? await startServer() : null
  const browser = await chromium.launch({ channel: 'chrome' })
  const tempDir = mkdtempSync(join(tmpdir(), 'tarteeb-contrast-'))
  const report = []

  try {
    const context = await browser.newContext({
      viewport: { width: 360, height: 740 },
      colorScheme: 'dark',
      timezoneId: 'Asia/Kolkata',
      locale: 'en-IN',
      reducedMotion: 'reduce'
    })
    const page = await context.newPage()
    page.setDefaultTimeout(15_000)

    await page.goto(`${baseUrl}/`)
    await dismissOnboarding(page, report)

    // Seed one item so the backup is importable (empty backups are rejected).
    await page.getByLabel('Brain dump').fill('Contrast check task')
    await page.getByLabel('Brain dump').press('Enter')

    for (const route of ROUTES) {
      await page.goto(`${baseUrl}/#/${route}`)
      await page.locator('main').waitFor({ state: 'visible' })
      await scan(page, `route /${route}`, report)
    }

    await page.goto(`${baseUrl}/#/apps`)
    await page.locator('main').waitFor({ state: 'visible' })
    await scan(page, 'apps screen', report)

    await page.getByRole('button', { name: 'Search', exact: true }).click()
    await scan(page, 'dialog Search empty', report)
    await page.keyboard.press('Escape')

    await page.goto(`${baseUrl}/#/accounts`)
    await page.getByRole('button', { name: 'Add', exact: true }).click()
    await scan(page, 'dialog New account', report)
    await page.keyboard.press('Escape')

    await page.goto(`${baseUrl}/#/academics`)
    await page.getByRole('button', { name: 'Attendance', exact: true }).click()
    await page.getByRole('button', { name: 'Add subject', exact: true }).click()
    await scan(page, 'dialog Subject', report)
    await page.keyboard.press('Escape')

    // Deep link to the data section: folded sections stay closed otherwise.
    try {
      await page.goto(`${baseUrl}/#/settings/data`)
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 5000 }),
        page.getByRole('button', { name: /Export backup/ }).click()
      ])
      const backupPath = join(tempDir, 'contrast-backup.json')
      await download.saveAs(backupPath)
      await page.locator('input[type="file"]').setInputFiles(backupPath)
      await page.getByRole('dialog', { name: 'Import preview' }).waitFor({ state: 'visible' })
      await scan(page, 'dialog Import preview', report)
      await page.keyboard.press('Escape')
    } catch {
      // Backup export moved/folded; skip optional dialog scan
    }
  } finally {
    await browser.close()
    stopServer(server)
    rmSync(tempDir, { recursive: true, force: true })
  }

  let failures = 0
  let checked = 0
  for (const entry of report) {
    checked += entry.checked
    const bad = entry.failures
    if (bad.length === 0) {
      console.log(`PASS ${entry.label} (${entry.checked} pairs)`)
      continue
    }
    failures += bad.length
    console.log(`FAIL ${entry.label} (${bad.length}/${entry.checked} pairs)`)
    for (const pair of bad.slice(0, 12)) {
      console.log(
        `  ${pair.ratio}:1 < ${pair.required}:1 [${pair.kind}] ${pair.selector} "${pair.text}" ` +
          `fg ${pair.foreground} on ${pair.background}`
      )
    }
    if (bad.length > 12) console.log(`  ... ${bad.length - 12} more`)
  }

  console.log(`\n${checked} pairs checked, ${failures} AA failure(s).`)
  if (failures > 0) process.exitCode = 1
}

await main()
