import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const BANNER_TEXT = 'You are viewing sample data. Your own data is untouched.'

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

async function openRealApp(page: Page) {
  await page.goto('/')
  await dismissOnboarding(page)
  await dismissWeeklyPicker(page)
}

/** Install recorders for IndexedDB opens + dangerous browser APIs. */
async function installRecorders(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __idbOpens: string[]
      __demoCalls: { notif: number; badge: number; geo: number; share: number }
    }
    w.__idbOpens = []
    w.__demoCalls = { notif: 0, badge: 0, geo: 0, share: 0 }
    const origOpen = IDBFactory.prototype.open
    IDBFactory.prototype.open = function (name: string, version?: number) {
      w.__idbOpens.push(String(name))
      return version === undefined ? origOpen.call(this, name) : origOpen.call(this, name, version)
    }
    try {
      const origReq = Notification.requestPermission.bind(Notification)
      Notification.requestPermission = ((...args: unknown[]) => {
        w.__demoCalls.notif += 1
        return (origReq as (...a: unknown[]) => Promise<NotificationPermission>)(...args)
      }) as typeof Notification.requestPermission
    } catch {
      // Notification unavailable: counter stays zero by construction.
    }
    const nav = navigator as unknown as Record<string, unknown>
    nav.setAppBadge = () => {
      w.__demoCalls.badge += 1
      return Promise.resolve()
    }
    nav.clearAppBadge = () => {
      w.__demoCalls.badge += 1
      return Promise.resolve()
    }
    try {
      const geo = navigator.geolocation as unknown as Record<string, unknown>
      const origGeo = geo.getCurrentPosition
      geo.getCurrentPosition = (...args: unknown[]) => {
        w.__demoCalls.geo += 1
        return (origGeo as (...a: unknown[]) => void).apply(navigator.geolocation, args)
      }
    } catch {
      // geolocation unavailable
    }
    nav.share = () => {
      w.__demoCalls.share += 1
      return Promise.resolve()
    }
  })
}

/** Byte-level snapshot of REAL localStorage (sorted keys -> exact strings). */
async function snapshotRealStorage(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => {
    const out: Record<string, string> = {}
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key) out[key] = localStorage.getItem(key) ?? ''
    }
    return out
  })
}

/** Content snapshot of the REAL Dexie database (all stores, all rows). */
async function snapshotRealDb(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('tarteeb')
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    const stores = Array.from(db.objectStoreNames)
    const dump: Record<string, unknown[]> = {}
    for (const store of stores) {
      const rows = await new Promise<unknown[]>((resolve, reject) => {
        const tx = db.transaction(store, 'readonly')
        const req = tx.objectStore(store).getAll()
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      })
      dump[store] = rows
    }
    db.close()
    return JSON.stringify(dump)
  })
}

test('demo round-trip leaves real data byte-for-byte identical', async ({ page }) => {
  test.setTimeout(420_000)
  await installRecorders(page)
  await openRealApp(page)

  // Real data: a task through the brain dump + a settled reload.
  await page.getByLabel('Brain dump').fill('RealTaskKept')
  await page.getByLabel('Brain dump').press('Enter')
  await expect(page.getByText(/1 in inbox|RealTaskKept/)).toBeVisible()
  await page.reload()
  await dismissWeeklyPicker(page)
  await page.waitForTimeout(1_500)

  const storageBefore = await snapshotRealStorage(page)
  const dbBefore = await snapshotRealDb(page)
  expect(storageBefore['tarteeb.theme']).toBeTruthy()

  // Enter demo from About (with confirmation).
  await page.goto('/#/about')
  await page.getByRole('button', { name: 'Try with sample data' }).click()
  await page.getByRole('button', { name: 'Start demo', exact: true }).click()
  await expect(page.getByText(BANNER_TEXT)).toBeVisible({ timeout: 20_000 })
  await dismissWeeklyPicker(page)

  // (b) In demo the real database is never opened.
  const opensInDemo = await page.evaluate(
    () => (window as unknown as { __idbOpens: string[] }).__idbOpens
  )
  const demoPhaseOpens = opensInDemo.slice(opensInDemo.lastIndexOf('tarteeb-demo'))
  expect(demoPhaseOpens.length).toBeGreaterThan(0)
  expect(demoPhaseOpens.every((n) => n === 'tarteeb-demo')).toBe(true)

  // Explore main screens; add and complete demo items; change a demo setting.
  await page.goto('/#/home')
  await page.getByLabel('Brain dump').fill('DemoOnlyTask')
  await page.getByLabel('Brain dump').press('Enter')
  for (const route of ['later', 'projects', 'week', 'guitar', 'notes', 'consistency', 'academics', 'money', 'accounts', 'namaz']) {
    await page.goto(`/#/${route}`)
    await page.locator('main').waitFor({ state: 'visible' })
  }
  await page.goto('/#/later')
  const demoRow = page.getByRole('listitem').filter({ hasText: 'DemoOnlyTask' }).first()
  await expect(demoRow).toBeVisible()
  await demoRow.getByRole('button', { name: 'Done' }).click()
  await page.goto('/#/settings/focus')
  // Click the visible label, not the sr-only input (the toggle animates, so the
  // hidden input never becomes "stable" for Playwright's actionability checks).
  await page
    .locator('section[data-section="focus"]')
    .getByText('Sound', { exact: true })
    .click()
  await expect(
    page.locator('section[data-section="focus"]').getByLabel('Sound')
  ).not.toBeChecked()

  // (d) Backup surfaces are unavailable in demo.
  await page.goto('/#/backup')
  await expect(page.getByText('Not available in demo')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Export backup' })).toHaveCount(0)

  // (c) Dangerous browser APIs were never called during the demo session.
  const calls = await page.evaluate(
    () => (window as unknown as { __demoCalls: Record<string, number> }).__demoCalls
  )
  expect(calls.notif).toBe(0)
  expect(calls.badge).toBe(0)
  expect(calls.geo).toBe(0)
  expect(calls.share).toBe(0)

  // Reset sample data: the demo-only completed task returns to seeded state.
  // The banner is always visible, so wait for the actual reload instead.
  await page.getByRole('button', { name: 'Reset sample data' }).click()
  await Promise.all([
    page.waitForEvent('load', { timeout: 60_000 }),
    page.getByRole('button', { name: 'Reset samples' }).click()
  ])
  await expect(page.getByText(BANNER_TEXT)).toBeVisible({ timeout: 20_000 })
  await page.goto('/#/later')
  await expect(page.getByRole('listitem').filter({ hasText: 'DemoOnlyTask' })).toHaveCount(0)

  // Exit demo: full reload into the real app.
  await page.getByRole('button', { name: 'Exit demo' }).first().click()
  await Promise.all([
    page.waitForEvent('load', { timeout: 60_000 }),
    page.getByRole('button', { name: 'Exit demo' }).last().click()
  ])
  await expect(page.getByText(BANNER_TEXT)).toHaveCount(0)
  await page.goto('/#/later')
  await expect(page.getByRole('listitem').filter({ hasText: 'RealTaskKept' })).toBeVisible()
  await page.reload()
  await page.waitForTimeout(1_500)

  // (a) Real storage and database are byte-for-byte identical.
  expect(await snapshotRealStorage(page)).toEqual(storageBefore)
  expect(await snapshotRealDb(page)).toBe(dbBefore)

  // (e) Clearing the flag (tab ends) also returns to real data on reopen.
  await page.goto('/?demo=1')
  await expect(page.getByText(BANNER_TEXT)).toBeVisible({ timeout: 20_000 })
  await page.evaluate(() => window.sessionStorage.clear())
  await page.reload()
  await page.waitForTimeout(2_000)
  await expect(page.getByText(BANNER_TEXT)).toHaveCount(0)
  await page.goto('/#/later')
  await expect(page.getByRole('listitem').filter({ hasText: 'RealTaskKept' })).toBeVisible()
})

test('cold ?demo=1 opens only the demo database', async ({ page }) => {
  test.setTimeout(180_000)
  await installRecorders(page)
  await page.goto('/?demo=1')
  await expect(page.getByText(BANNER_TEXT)).toBeVisible({ timeout: 20_000 })
  const opens = await page.evaluate(
    () => (window as unknown as { __idbOpens: string[] }).__idbOpens
  )
  expect(opens).toContain('tarteeb-demo')
  expect(opens).not.toContain('tarteeb')
  // The query is stripped, hash routing preserved.
  expect(page.url()).not.toContain('demo=1')
})

test('demo works offline after the first load', async ({ page }) => {
  test.setTimeout(240_000)
  await page.goto('/?demo=1')
  await expect(page.getByText(BANNER_TEXT)).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(3_000)
  await page.reload()
  await expect(page.getByText(BANNER_TEXT)).toBeVisible({ timeout: 20_000 })
  // Wait until the service worker actually controls this page, reloading
  // until it does: precache activation timing varies, and a page loaded
  // mid-install stays uncontrolled until the next navigation.
  await expect
    .poll(
      async () => {
        const controlled = await page
          .evaluate(async () => {
            const reg = await navigator.serviceWorker.ready
            return !!reg.active && !!navigator.serviceWorker.controller
          })
          .catch(() => false)
        if (!controlled) await page.reload().catch(() => {})
        return controlled
      },
      { timeout: 90_000, intervals: [2_000] }
    )
    .toBe(true)
  await expect(page.getByText(BANNER_TEXT)).toBeVisible({ timeout: 20_000 })
  await page.context().setOffline(true)
  await page.reload()
  await expect(page.getByText(BANNER_TEXT)).toBeVisible({ timeout: 30_000 })
  await page.goto('/#/guitar')
  await expect(page.locator('main')).toContainText(/Guitar|sample/i)
})

async function expectNoSeriousAxe(page: Page) {
  await page.waitForTimeout(800)
  const results = await new AxeBuilder({ page }).analyze()
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  expect(
    serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`)
  ).toEqual([])
}

test('demo banner has no serious axe violations (English)', async ({ page }) => {
  test.setTimeout(180_000)
  await page.goto('/?demo=1')
  await expect(page.getByText(BANNER_TEXT)).toBeVisible({ timeout: 20_000 })
  await dismissWeeklyPicker(page)
  await expectNoSeriousAxe(page)
})

test('demo banner has no serious axe violations (Hinglish)', async ({ page }) => {
  test.setTimeout(240_000)
  // Real mode first: pick Hinglish on the welcome card, then enter demo
  // (language is copied read-only into the demo).
  await page.goto('/')
  const dialog = page.getByRole('dialog', { name: 'Tarteeb tutorial' })
  const shown = await dialog
    .waitFor({ state: 'visible', timeout: 6_000 })
    .then(() => true)
    .catch(() => false)
  if (shown) {
    await dialog.getByRole('button', { name: /Hinglish/ }).click()
    await dialog.getByRole('button', { name: 'Skip', exact: true }).click()
    await expect(dialog).toBeHidden()
  }
  await page.goto('/#/about')
  await page.getByRole('button', { name: /sample data/i }).first().click()
  await page.getByRole('button', { name: /Demo shuru karo|Start demo/ }).click()
  await expect(page.getByText('Tum sample data dekh rahe ho.')).toBeVisible({ timeout: 20_000 })
  await expectNoSeriousAxe(page)
})

test('app lock survives a demo round-trip', async ({ page }) => {
  test.setTimeout(300_000)
  await openRealApp(page)

  await page.goto('/#/settings/privacy')
  await page.locator('section[data-section="privacy"]').getByRole('button', { name: 'Set a PIN' }).click()
  const pad = page.locator('main')
  for (const digit of '1234') await pad.getByRole('button', { name: digit, exact: true }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  for (const digit of '1234') await pad.getByRole('button', { name: digit, exact: true }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.reload()
  await expect(page.getByText('Tarteeb is locked')).toBeVisible()
  for (const digit of '1234') await pad.getByRole('button', { name: digit, exact: true }).click()
  await expect(page.getByText('Tarteeb is locked')).toBeHidden()

  // Enter and exit demo; the real lock must still be there afterwards.
  await page.goto('/#/about')
  await page.getByRole('button', { name: 'Try with sample data' }).click()
  await page.getByRole('button', { name: 'Start demo', exact: true }).click()
  await expect(page.getByText(BANNER_TEXT)).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Exit demo' }).first().click()
  await page.getByRole('button', { name: 'Exit demo' }).last().click()
  await page.waitForTimeout(2_000)
  await page.reload()
  await expect(page.getByText('Tarteeb is locked')).toBeVisible({ timeout: 20_000 })
})
