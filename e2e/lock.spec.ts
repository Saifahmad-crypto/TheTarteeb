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
}

async function pressPin(page: Page, pin: string) {
  const pad = page.locator('main')
  for (const digit of pin) {
    await pad.getByRole('button', { name: digit, exact: true }).click()
  }
}

async function enterPinWithContinue(page: Page, pin: string) {
  await pressPin(page, pin)
  await page.getByRole('button', { name: 'Continue' }).click()
}

test('lock setup, locked DOM hides data, share writes while locked, forgot PIN, backoff', async ({
  page
}) => {
  test.setTimeout(240_000)
  await page.goto('/')
  await dismissOnboarding(page)
  await dismissWhatsNew(page)
  await dismissWeeklyPicker(page)

  // A private-looking task that must never appear while locked.
  await page.getByLabel('Brain dump').fill('SecretAlphaTask')
  await page.getByLabel('Brain dump').press('Enter')
  await expect(page.getByText(/1 in inbox/)).toBeVisible()

  // Set up the lock in Privacy settings.
  await page.goto('/#/settings/privacy')
  const privacy = page.locator('section[data-section="privacy"]')
  await privacy.getByRole('button', { name: 'Set a PIN' }).click()
  await enterPinWithContinue(page, '1234')
  await pressPin(page, '1234')
  const codeLocator = page.getByText(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/)
  await expect(codeLocator).toBeVisible()
  const recoveryCode = (await codeLocator.innerText()).trim()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(privacy.getByText('App lock is on.')).toBeVisible()

  // Export must not contain the lock config/hash.
  const lockRaw = await page.evaluate(() => window.localStorage.getItem('tarteeb.lock.v1') ?? '')
  const lockHash = JSON.parse(lockRaw).hash as string
  const downloadPromise = page.waitForEvent('download')
  await page.goto('/#/settings/data')
  await page.getByRole('button', { name: /Export/ }).first().click()
  const download = await downloadPromise
  const path = await download.path()
  const { readFileSync } = await import('node:fs')
  const exported = readFileSync(path!, 'utf8')
  expect(exported).not.toContain(lockHash)
  expect(exported).not.toContain('tarteeb.lock')

  // Reload: locked, lock screen only, no private text in the DOM.
  await page.reload()
  await expect(page.getByText('Tarteeb is locked')).toBeVisible()
  await expect(page.locator('body')).not.toContainText('SecretAlphaTask')

  // A share while locked still saves into the brain dump (nothing shown).
  await page.goto('/share?text=SharedWhileLocked')
  await expect(page.getByText('Tarteeb is locked')).toBeVisible()
  await page.waitForTimeout(800)
  await expect(page.locator('body')).not.toContainText('SharedWhileLocked')

  // Wrong PIN fails calmly; the right PIN unlocks and the shared text is there.
  await pressPin(page, '9999')
  await expect(page.getByText('Wrong PIN. Try again.')).toBeVisible()
  await pressPin(page, '1234')
  await expect(page.getByText('Tarteeb is locked')).toHaveCount(0)
  await page.goto('/#/later')
  await expect(page.getByText('SecretAlphaTask')).toBeVisible()
  await expect(page.getByText('SharedWhileLocked')).toBeVisible()

  // Returning from the background locks immediately (idle = immediately).
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.getByText('Tarteeb is locked')).toBeVisible()

  // Forgot PIN with the saved recovery code sets a new PIN.
  await page.getByRole('button', { name: 'Forgot PIN?' }).click()
  await page.locator('input').fill(recoveryCode)
  await page.getByRole('button', { name: 'Continue' }).click()
  await enterPinWithContinue(page, '5678')
  await pressPin(page, '5678')
  await expect(page.getByText(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/)).toBeVisible()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText('SecretAlphaTask')).toBeVisible()

  // New PIN works after reload; five wrong tries trigger the backoff wait.
  await page.reload()
  await expect(page.getByText('Tarteeb is locked')).toBeVisible()
  for (let i = 0; i < 5; i++) {
    await pressPin(page, '1111')
    await page.waitForTimeout(400)
  }
  await expect(page.getByText(/Too many tries|Wait .* before trying again/).first()).toBeVisible()
})

test('erase from the lock screen clears the device after typing the word', async ({ page }) => {
  test.setTimeout(180_000)
  await page.goto('/#/settings/privacy')
  await dismissOnboarding(page)
  await dismissWhatsNew(page)
  await dismissWeeklyPicker(page)
  const privacy = page.locator('section[data-section="privacy"]')
  await privacy.getByRole('button', { name: 'Set a PIN' }).click()
  await enterPinWithContinue(page, '4321')
  await pressPin(page, '4321')
  await page.getByRole('button', { name: 'Continue' }).click()

  await page.reload()
  await expect(page.getByText('Tarteeb is locked')).toBeVisible()
  await page.getByRole('button', { name: 'Erase everything' }).click()
  await expect(page.getByText('Erase this device?')).toBeVisible()
  await page.locator('input').fill('ERASE')
  await page.getByRole('button', { name: 'Erase everything' }).click()

  // Fresh start: tutorial is back and the lock is gone.
  await expect(page.getByRole('dialog', { name: 'Tarteeb tutorial' })).toBeVisible()
  await expect(page.getByText('Tarteeb is locked')).toHaveCount(0)
})
