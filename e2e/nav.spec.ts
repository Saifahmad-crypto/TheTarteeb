import { expect, test, type Page } from '@playwright/test'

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
  if ((await page.evaluate(() => new Date().getDay()).catch(() => -1)) !== 1) return
  const picker = page.getByRole('dialog', { name: /hafte ka focus|week's focus/i })
  const shown = await picker
    .waitFor({ state: 'visible', timeout: 12_000 })
    .then(() => true)
    .catch(() => false)
  if (!shown) return
  const skip = picker.getByRole('button', { name: /Is hafte skip|Skip this week/i })
  if (await skip.isVisible().catch(() => false)) await skip.click()
  else await page.keyboard.press('Escape')
  await picker.waitFor({ state: 'hidden' }).catch(() => {})
}

async function openApp(page: Page) {
  await page.goto('/')
  await dismissOnboarding(page)
  await dismissWeeklyPicker(page)
}

function navButton(page: Page, name: string) {
  return page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name, exact: true })
}

test('bottom bar has five items and Plan shell segments switch with replace', async ({ page }) => {
  await openApp(page)
  for (const label of ['Home', 'Plan', 'Focus', 'Review', 'Apps']) {
    await expect(navButton(page, label)).toBeVisible()
  }
  await expect(navButton(page, 'Home')).toHaveAttribute('aria-current', 'page')

  await navButton(page, 'Plan').click()
  await expect(page).toHaveURL(/#\/later$/)
  const tablist = page.getByRole('tablist', { name: 'Main navigation' })
  await expect(tablist.getByRole('tab', { name: 'Later' })).toHaveAttribute('aria-selected', 'true')
  await expect(navButton(page, 'Plan')).toHaveAttribute('aria-current', 'page')

  const historyLength = await page.evaluate(() => window.history.length)
  await tablist.getByRole('tab', { name: 'Projects' }).click()
  await expect(page).toHaveURL(/#\/projects$/)
  expect(await page.evaluate(() => window.history.length)).toBe(historyLength)
  await expect(tablist.getByRole('tab', { name: 'Projects' })).toHaveAttribute('aria-selected', 'true')
})

test('learn alias and deadlines route resolve inside Plan', async ({ page }) => {
  await openApp(page)
  await page.goto('/#/learn')
  await expect(page.getByRole('heading', { name: /Learn|Seekhna/ }).first()).toBeVisible()
  await expect(navButton(page, 'Plan')).toHaveAttribute('aria-current', 'page')

  await page.goto('/#/deadlines')
  await expect(page.locator('#later-deadlines')).toBeVisible()
  const tablist = page.getByRole('tablist', { name: 'Main navigation' })
  await expect(tablist.getByRole('tab', { name: 'Deadlines' })).toHaveAttribute('aria-selected', 'true')
})

test('focus shell segments open refresh tabs and highlight Focus', async ({ page }) => {
  await openApp(page)
  await page.goto('/#/refresh?c=breaks')
  await expect(navButton(page, 'Focus')).toHaveAttribute('aria-current', 'page')
  const tablist = page.getByRole('tablist', { name: 'Main navigation' })
  await expect(tablist.getByRole('tab', { name: 'Breaks' })).toHaveAttribute('aria-selected', 'true')

  await tablist.getByRole('tab', { name: 'Timer' }).click()
  await expect(page).toHaveURL(/#\/focus$/)
})

test('review shell shows Done and gated segments follow modules', async ({ page }) => {
  await openApp(page)
  await page.goto('/#/settings/modules')
  await page.getByRole('switch', { name: 'Insights', exact: true }).click()
  await expect(page.getByRole('switch', { name: 'Insights', exact: true })).toHaveAttribute('aria-checked', 'false')

  await page.goto('/#/week')
  const tablist = page.getByRole('tablist', { name: 'Main navigation' })
  await expect(tablist.getByRole('tab', { name: 'Week', exact: true })).toBeVisible()
  await expect(tablist.getByRole('tab', { name: 'Done' })).toBeVisible()
  await expect(tablist.getByRole('tab', { name: 'Insights' })).toBeHidden()
  await expect(navButton(page, 'Review')).toHaveAttribute('aria-current', 'page')
})

test('apps tiles follow module toggles and deep note route highlights Apps', async ({ page }) => {
  await openApp(page)
  await page.goto('/#/apps')
  await expect(page.getByRole('button', { name: /Money/ }).first()).toBeVisible()

  await page.goto('/#/settings/modules')
  await page.getByRole('switch', { name: 'Money', exact: true }).click()
  await expect(page.getByRole('switch', { name: 'Money', exact: true })).toHaveAttribute('aria-checked', 'false')

  await page.goto('/#/apps')
  await expect(page.getByRole('button', { name: /Money/ }).first()).toBeHidden()
  await expect(navButton(page, 'Apps')).toHaveAttribute('aria-current', 'page')

  await page.goto('/#/notes')
  await expect(navButton(page, 'Apps')).toHaveAttribute('aria-current', 'page')
})

test('keyboard go-chords still work', async ({ page }) => {
  await openApp(page)
  await page.keyboard.press('g')
  await page.keyboard.press('a')
  await expect(page).toHaveURL(/#\/academics/)
  await page.keyboard.press('g')
  await page.keyboard.press('h')
  await expect(page).toHaveURL(/#\/$/)
})

test('apps tiles do not overflow at extra-large text on 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await openApp(page)
  await page.goto('/#/settings')
  await page.getByRole('button', { name: 'Extra large' }).waitFor({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Extra large' }).click()
  await page.goto('/#/apps')
  await page.getByRole('button', { name: /Academics/ }).waitFor({ timeout: 15_000 })
  await page.waitForTimeout(1200)
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  )
  expect(overflow).toBeLessThanOrEqual(1)
})

test('wide screen shows the left rail', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 })
  await openApp(page)
  const box = await page.getByRole('navigation', { name: 'Main navigation' }).boundingBox()
  expect(box).not.toBeNull()
  expect(box!.x).toBeLessThanOrEqual(1)
  expect(box!.width).toBeLessThanOrEqual(90)
})
