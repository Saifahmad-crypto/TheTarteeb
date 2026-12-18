import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function dismissWeeklyPicker(page: Page) {
  if ((await page.evaluate(() => new Date().getDay()).catch(() => -1)) !== 1) return
  const picker = page.getByRole('dialog', { name: /hafte ka focus|week's focus/i })
  const shown = await picker
    .waitFor({ state: 'visible', timeout: 20_000 })
    .then(() => true)
    .catch(() => false)
  if (!shown) return
  const skip = picker.getByRole('button', { name: /Is hafte skip|Skip this week/i })
  if (await skip.isVisible().catch(() => false)) await skip.click()
  else await page.keyboard.press('Escape')
  await picker.waitFor({ state: 'hidden' }).catch(() => {})
}

/** Skip from the language card: nothing is hidden (all modules stay on). */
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

async function openApp(page: Page) {
  await page.goto('/')
  await dismissOnboarding(page)
  await dismissWeeklyPicker(page)
}

async function openModules(page: Page) {
  await page.goto('/#/settings/modules')
  await expect(page.getByRole('switch', { name: 'Money', exact: true })).toBeVisible()
}

test('Minimal preset hides optional surfaces, chunk stays unloaded, deep link is calm', async ({ page }) => {
  const moneyChunks: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('MoneyPage')) moneyChunks.push(request.url())
  })
  await openApp(page)
  await openModules(page)

  await page.getByRole('button', { name: /^Minimal/ }).click()
  await expect(page.getByRole('heading', { name: /Apply Minimal/ })).toBeVisible()
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect(page.getByRole('switch', { name: 'Money', exact: true })).toHaveAttribute('aria-checked', 'false')

  // Deep link to an off module opens the calm off screen, never the chunk.
  await page.goto('/#/money')
  await expect(page.getByRole('heading', { name: 'This module is off' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Turn on Money' })).toBeVisible()
  expect(moneyChunks).toEqual([])

  // Apps screen no longer offers a Money tile.
  await page.goto('/#/apps')
  await expect(page.getByRole('heading', { name: 'Apps' }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: /Money/ }).first()).toBeHidden()

  // Turning it on from the off screen loads the real page.
  await page.goto('/#/money')
  await page.getByRole('button', { name: 'Turn on Money' }).click()
  await expect(page.getByRole('heading', { name: 'Money', exact: true }).first()).toBeVisible()
})

test('module data survives off and on', async ({ page }) => {
  await openApp(page)
  await page.goto('/#/money')
  await page.locator('input[aria-label="Amount"]').fill('250')
  await page.getByPlaceholder('Note (optional)').fill('Module survival entry')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.locator('li').filter({ hasText: 'Module survival entry' }).first()).toBeVisible({
    timeout: 15_000
  })

  await openModules(page)
  await page.getByRole('switch', { name: 'Money', exact: true }).click()
  await expect(page.getByRole('switch', { name: 'Money', exact: true })).toHaveAttribute('aria-checked', 'false')

  await page.goto('/#/money')
  await expect(page.getByRole('heading', { name: 'This module is off' })).toBeVisible()
  await page.getByRole('button', { name: 'Turn on Money' }).click()
  await expect(page.locator('li').filter({ hasText: 'Module survival entry' }).first()).toBeVisible({
    timeout: 15_000
  })
})

test('namaz off confirms ramadan off; ramadan on brings namaz back', async ({ page }) => {
  await openApp(page)
  await openModules(page)
  await page.getByRole('switch', { name: 'Namaz', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Ramadan will turn off too' })).toBeVisible()
  await page.getByRole('button', { name: 'Turn off', exact: true }).click()
  await expect(page.getByRole('switch', { name: 'Namaz', exact: true })).toHaveAttribute('aria-checked', 'false')

  await page.goto('/#/ramadan')
  await expect(page.getByRole('heading', { name: 'This module is off' })).toBeVisible()
  await page.getByRole('button', { name: 'Turn on Ramadan' }).click()
  await expect(page.getByRole('heading', { name: /Ramadan/ }).first()).toBeVisible()

  await page.goto('/#/namaz')
  await expect(page.getByRole('heading', { name: /Namaz|Prayer/ }).first()).toBeVisible()
})

test('fresh profile sees the choice card with Minimal preselected; Skip keeps Minimal', async ({ page }) => {
  await page.goto('/')
  const dialog = page.getByRole('dialog', { name: 'Tarteeb tutorial' })
  await dialog.getByRole('button', { name: /^English/ }).click()
  await expect(dialog.getByRole('heading', { name: 'What will you use Tarteeb for?' })).toBeVisible()
  await expect(dialog.getByRole('switch', { name: 'Academics' })).toHaveAttribute('aria-checked', 'false')
  await dialog.getByRole('button', { name: 'Skip', exact: true }).click()
  await expect(dialog).toBeHidden()

  await page.goto('/#/money')
  await expect(page.getByRole('heading', { name: 'This module is off' })).toBeVisible()
})

test('existing profile gets the one-time Tidy card', async ({ page }) => {
  await openApp(page)
  // Simulate a pre-18a profile: onboarding done, choice never made, tidy unseen.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('tarteeb')
      request.onerror = () => reject(request.error)
      request.onsuccess = () => resolve(request.result)
    })
    const tx = db.transaction('meta', 'readwrite')
    const store = tx.objectStore('meta')
    const row = await new Promise<{ key: string; value: string } | undefined>((resolve, reject) => {
      const get = store.get('settings')
      get.onerror = () => reject(get.error)
      get.onsuccess = () => resolve(get.result as { key: string; value: string } | undefined)
    })
    const settings = JSON.parse(row?.value ?? '{}') as Record<string, unknown>
    const modules = (settings.modules as Record<string, unknown>) ?? {}
    settings.modules = {
      ...modules,
      onboardingChoiceDone: false,
      tidyCardSeen: false,
      enabled: {
        academics: true, namaz: true, ramadan: true, money: true, guitar: true,
        notes: true, accounts: true, insights: true, reviews: true
      }
    }
    // 18b: Tidy competes in the max-two contextual zone; hide the higher
    // priority cards for today so the Tidy card itself is the one picked.
    const today = new Date().toISOString().slice(0, 10)
    settings.homeLayout = {
      ...(settings.homeLayout as Record<string, unknown>),
      hideContextualUntil: { eveningReview: today, weeklyReview: today, exam: today, ramadan: today, guitar: today }
    }
    settings.onboardingDone = true
    await new Promise<void>((resolve, reject) => {
      const put = store.put({ key: 'settings', value: JSON.stringify(settings) })
      put.onerror = () => reject(put.error)
      put.onsuccess = () => resolve()
    })
    db.close()
  })
  await page.reload()
  await dismissWeeklyPicker(page)
  await expect(page.getByText(/Tidy your app/)).toBeVisible()
  // Last "Not now": the guidance card (also "Not now") sits earlier in the DOM.
  await page.getByRole('button', { name: 'Not now' }).last().click()
  await expect(page.getByText(/Tidy your app/)).toBeHidden()
  await page.reload()
  await expect(page.getByText(/Tidy your app/)).toBeHidden()
})

test('modules settings and off screen have no serious axe violations', async ({ page }) => {
  await openApp(page)
  await openModules(page)
  // The modules section is folded by default now; open it first.
  const modulesToggle = page
    .locator('section[data-section="modules"]')
    .getByRole('button', { name: 'Open this section' })
  if (await modulesToggle.isVisible().catch(() => false)) await modulesToggle.click()
  await page.waitForTimeout(800)
  const settingsAxe = await new AxeBuilder({ page }).analyze()
  expect(settingsAxe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([])

  await page.getByRole('switch', { name: 'Money', exact: true }).click()
  await expect(page.getByRole('switch', { name: 'Money', exact: true })).toHaveAttribute('aria-checked', 'false')
  await page.goto('/#/money')
  await expect(page.getByRole('heading', { name: 'This module is off' })).toBeVisible()
  await page.waitForTimeout(800)
  const offAxe = await new AxeBuilder({ page }).analyze()
  expect(offAxe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([])
})
