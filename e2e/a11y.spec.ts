import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const ROUTES = [
  '',
  'focus',
  'week',
  'later',
  'projects',
  'learning',
  'done',
  'settings',
  'backup',
  'namaz',
  'accounts',
  'about',
  'academics',
  'eveningReview',
  'consistency',
  'refresh',
  'whatsnew',
  'timeline',
  'insights',
  'money',
  'ramadan',
  'ramadanHistory',
  'notes',
  'weeklyReview',
  'guitar'
]

async function dismissOnboarding(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Tarteeb tutorial' })
  const shown = await dialog
    .waitFor({ state: 'visible', timeout: 4_000 })
    .then(() => true)
    .catch(() => false)
  if (!shown) return
  await dialog.getByRole('button', { name: 'Skip', exact: true }).click()
  await expect(dialog).toBeHidden()
}


async function dismissWeeklyPicker(page: Page) {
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

async function dismissWhatsNew(page: Page) {
  const dialog = page.getByRole('dialog', { name: /Naya kya hai|What.s new/i })
  if (await dialog.isVisible().catch(() => false)) {
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' }).catch(() => {})
  }
  await dismissWeeklyPicker(page)
}

const problems: string[] = []

async function scan(page: Page, label: string) {
  await page.locator('main').waitFor({ state: 'visible' })
  // Let the lazy route chunk and its data land before the scan.
  await page.waitForTimeout(350)
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  const serious = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical'
  )
  for (const violation of serious) {
    problems.push(`${label}: ${violation.id} (${violation.impact}) ×${violation.nodes.length}: ${violation.help}`)
    for (const node of violation.nodes.slice(0, 4)) {
      problems.push(`  ${node.target.join(' ')} :: ${node.html.slice(0, 160)}`)
    }
  }
}

test('every screen is free of serious axe violations', async ({ page }) => {
  test.setTimeout(240_000)
  await page.goto('/')
  await dismissOnboarding(page)
  await dismissWhatsNew(page)

  // One real row so Later, Done and search render content, not only empty states.
  await page.getByLabel('Brain dump').fill('Accessibility check task')
  await page.getByLabel('Brain dump').press('Enter')

  for (const route of ROUTES) {
    await page.goto(`/#/${route}`)
    await scan(page, `route /${route}`)
  }

  // The note editor is a sub-screen of /notes; scan it explicitly.
  await page.goto('/#/notes')
  await page.getByRole('button', { name: 'New note' }).first().click()
  await scan(page, 'note editor')

  await page.goto('/#/apps')
  await scan(page, 'apps screen')

  await page.getByRole('button', { name: 'Search', exact: true }).click()
  await scan(page, 'dialog Search')
  await page.keyboard.press('Escape')

  expect(problems.join('\n')).toBe('')
})

test('all accents keep home axe-clean', async ({ page }) => {
  test.setTimeout(180_000)
  await page.goto('/')
  await dismissOnboarding(page)
  await dismissWhatsNew(page)
  for (const color of ['Blue', 'Amber', 'Green', 'Violet']) {
    await page.goto('/#/settings')
    await page.getByRole('button', { name: color, exact: true }).waitFor({ timeout: 15_000 })
    await page.getByRole('button', { name: color, exact: true }).click()
    await page.waitForTimeout(400)
    await page.goto('/')
    await page.waitForTimeout(900)
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    const serious = results.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical'
    )
    expect(serious.map((v) => v.id)).toEqual([])
  }
})

