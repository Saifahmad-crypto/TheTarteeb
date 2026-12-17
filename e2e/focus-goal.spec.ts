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

async function dismissWhatsNew(page: Page) {
  const dialog = page.getByRole('dialog', { name: /Naya kya hai|What.s new/i })
  if (await dialog.isVisible().catch(() => false)) {
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' }).catch(() => {})
  }
}

test('daily goal: set it, see chip and ring, reach it and celebrate once', async ({ page }) => {
  test.setTimeout(240_000)
  await page.goto('/#/settings/focus')
  await dismissOnboarding(page)
  await dismissWhatsNew(page)

  const focus = page.locator('section[data-section="focus"]')
  await expect(focus).toBeVisible()

  // Enable the goal and pick the 30-minute preset.
  await focus.locator('label', { hasText: 'Daily focus goal' }).click()
  await expect(focus.getByRole('button', { name: '30 min' })).toBeVisible()
  await focus.getByRole('button', { name: '30 min' }).click()
  await expect(focus.getByRole('button', { name: '30 min' })).toHaveAttribute('aria-pressed', 'true')

  // Shrink both timers to 1 minute so the goal is reachable in the test.
  await focus.getByRole('spinbutton', { name: 'Custom min' }).fill('1')
  await focus.getByRole('spinbutton', { name: 'Custom min' }).press('Tab')
  await focus.getByRole('spinbutton', { name: 'Focus min' }).fill('1')
  await focus.getByRole('spinbutton', { name: 'Focus min' }).press('Tab')

  // Home chip shows today's progress against the goal.
  await page.goto('/#/home')
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect(page.getByText('Focus 0 / 1 min')).toBeVisible({ timeout: 20_000 })

  // Focus screen ring shows the same progress.
  await page.goto('/#/focus')
  await expect(page.getByText('0 of 1 min')).toBeVisible()

  // Run the 1-minute session to completion; reaching the goal celebrates.
  await page.getByRole('button', { name: /start/i }).first().click()
  await expect(page.getByText(/Daily goal reached/)).toBeVisible({ timeout: 120_000 })
})
