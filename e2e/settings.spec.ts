import { expect, test, type Page } from '@playwright/test'

const SECTION_IDS = [
  'general',
  'home',
  'focus',
  'prayer',
  'academics',
  'reminders',
  'data',
  'privacy',
  'about'
] as const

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

async function dismissWhatsNew(page: Page) {
  const dialog = page.getByRole('dialog', { name: /Naya kya hai|What.s new/i })
  if (await dialog.isVisible().catch(() => false)) {
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' }).catch(() => {})
  }
}

function section(page: Page, id: string) {
  return page.locator(`section[data-section="${id}"]`)
}

test('settings are grouped in sections; search filters and a change persists', async ({
  page
}) => {
  test.setTimeout(180_000)
  await page.goto('/#/settings')
  await dismissOnboarding(page)
  await dismissWhatsNew(page)

  for (const id of SECTION_IDS) {
    await expect(section(page, id)).toBeVisible()
  }

  // Previously existing settings are still reachable in their sections.
  await expect(section(page, 'general').getByRole('button', { name: /Short, calm English/ })).toBeVisible()
  await expect(section(page, 'general').getByLabel('Week start')).toBeVisible()
  await expect(section(page, 'home').getByRole('heading', { name: 'Celebrations' })).toBeVisible()
  // Everyday sections start open; the rest are folded and can be opened.
  for (const id of ['focus', 'prayer', 'data', 'privacy', 'about']) {
    const toggle = section(page, id).getByRole('button', { name: 'Open this section' })
    if (await toggle.isVisible().catch(() => false)) await toggle.click()
  }
  await expect(section(page, 'focus').getByRole('spinbutton', { name: 'Focus min' })).toBeVisible()
  await expect(section(page, 'prayer').getByText(/Prayer times|Namaz/i).first()).toBeVisible()
  await expect(section(page, 'data').getByRole('button', { name: /Export/ })).toBeVisible()
  await expect(section(page, 'privacy').getByRole('switch', { name: 'Voice input' })).toBeVisible()
  await expect(section(page, 'about').getByText(/v7\./)).toBeVisible()

  const search = page.getByLabel('Search settings')
  await search.fill('namaz')
  await expect(section(page, 'prayer')).toBeVisible()
  await expect(section(page, 'general')).toBeHidden()

  // Hinglish keyword finds the Focus section.
  await search.fill('aawaz')
  await expect(section(page, 'focus')).toBeVisible()
  await expect(section(page, 'prayer')).toBeHidden()

  // Change a setting found via search; it survives reload.
  await search.fill('theme')
  await section(page, 'general').getByRole('group').getByRole('button', { name: 'Dark', exact: true }).click()
  await expect(
    section(page, 'general').getByRole('group').getByRole('button', { name: 'Dark', exact: true })
  ).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(
    section(page, 'general').getByRole('group').getByRole('button', { name: 'Dark', exact: true })
  ).toHaveAttribute('aria-pressed', 'true')
})

test('deep link highlights the section; Namaz opens the prayer section', async ({ page }) => {
  await page.goto('/#/settings/prayer')
  await dismissOnboarding(page)
  await dismissWhatsNew(page)
  await expect(section(page, 'prayer')).toBeVisible()
  await expect(section(page, 'prayer')).toHaveAttribute('data-highlighted', 'true')

  await page.goto('/#/namaz')
  await page.getByRole('button', { name: 'Open prayer settings' }).click()
  await expect(page).toHaveURL(/#\/settings\/prayer/)
  await expect(section(page, 'prayer')).toBeVisible()
})

test('resetting a section restores defaults and can be undone', async ({ page }) => {
  await page.goto('/#/settings')
  await dismissOnboarding(page)
  await dismissWhatsNew(page)

  const general = section(page, 'general')
  const darkButton = () =>
    general.getByRole('group').getByRole('button', { name: 'Dark', exact: true })
  const systemButton = () =>
    general.getByRole('group').getByRole('button', { name: 'System', exact: true })
  await darkButton().click()
  await expect(darkButton()).toHaveAttribute('aria-pressed', 'true')

  await general.getByRole('button', { name: 'Reset this section to defaults' }).click()
  const dialog = page.getByRole('dialog', { name: 'Reset this section?' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Reset this section to defaults' }).click()
  await expect(systemButton()).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(darkButton()).toHaveAttribute('aria-pressed', 'true')
})

test('command palette opens settings sections', async ({ page }) => {
  await page.goto('/')
  await dismissOnboarding(page)
  await dismissWhatsNew(page)
  const palette = page.getByRole('dialog', { name: /Command palette|palette/i })
  // The shortcut registers once settings are ready; retry until it lands.
  await expect
    .poll(
      async () => {
        await page.keyboard.press('Control+k')
        return palette.isVisible().catch(() => false)
      },
      { timeout: 20_000, intervals: [1_000] }
    )
    .toBe(true)
  await palette.getByRole('combobox').fill('Prayer and Ramadan')
  await palette.getByRole('option', { name: 'Prayer and Ramadan' }).click()
  await expect(page).toHaveURL(/#\/settings\/prayer/)
  await expect(section(page, 'prayer')).toBeVisible()
})

test('section header pins while its content scrolls past, then releases', async ({ page }) => {
  await page.goto('/#/settings')
  await dismissOnboarding(page)
  await dismissWhatsNew(page)

  const header = section(page, 'general').locator(':scope > div').first()
  const restTop = await header.evaluate((el) => el.getBoundingClientRect().top)
  // At rest no hairline: the resting page must stay pixel-identical.
  await expect(header.locator('span.bg-line')).toHaveCount(0)

  await page.evaluate(() => window.scrollTo(0, 1400))
  await expect
    .poll(() => header.evaluate((el) => el.getBoundingClientRect().top))
    .toBeLessThan(1)
  // The pinned header paints its hairline so content can't read through it.
  await expect(header.locator('span.bg-line')).toHaveCount(1)

  await page.evaluate(() => window.scrollTo(0, 0))
  await expect
    .poll(() => header.evaluate((el) => el.getBoundingClientRect().top))
    .toBeCloseTo(restTop, 0)
  await expect(header.locator('span.bg-line')).toHaveCount(0)
})
