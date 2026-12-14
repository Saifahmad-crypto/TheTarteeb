import { expect, test, type Page } from '@playwright/test'

/**
 * Deterministic English screenshots for the phase 8b dark-theme audit.
 * The light project is captured from the pre-8b-2 build, so any accidental
 * change to the light theme shows up as a diff. Run the same test in both
 * visual projects to compare light and dark.
 */
test.use({
  viewport: { width: 360, height: 740 },
  timezoneId: 'Asia/Kolkata',
  locale: 'en-IN',
  reducedMotion: 'reduce'
})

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
  'about'
]

async function dismissOnboarding(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Tarteeb tutorial' })
  const shown = await dialog
    .waitFor({ state: 'visible', timeout: 4_000 })
    .then(() => true)
    .catch(() => false)
  if (!shown) return
  const english = dialog.getByRole('button', { name: /^English/ })
  if (await english.isVisible().catch(() => false)) await english.click()

  const everything = dialog.getByRole('button', { name: /^Everything/ })
  if (await everything.isVisible().catch(() => false)) await everything.click()
  await dialog.getByRole('button', { name: 'Skip', exact: true }).click()
  await expect(dialog).toBeHidden()
}

/** Adds focus sessions for the fixed week so the Week chart has real bars. */
async function seedWeekSessions(page: Page) {
  await page.evaluate(async () => {
    const rows = [
      { category: 'Study', startedAt: '2026-12-07T04:30:00.000Z', durationMinutes: 60 },
      { category: 'Study', startedAt: '2026-12-08T04:30:00.000Z', durationMinutes: 30 },
      { category: 'Study', startedAt: '2026-12-09T04:30:00.000Z', durationMinutes: 120 },
      { category: 'Guitar', startedAt: '2026-12-10T04:30:00.000Z', durationMinutes: 45 },
      { category: 'Web', startedAt: '2026-12-11T04:30:00.000Z', durationMinutes: 80 }
    ].map((row) => ({
      ...row,
      linkedTaskId: null,
      projectId: null,
      endedAt: new Date(new Date(row.startedAt).getTime() + row.durationMinutes * 60_000).toISOString(),
      type: 'focus',
      completed: true
    }))

    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('tarteeb')
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        const tx = db.transaction('sessions', 'readwrite')
        tx.onerror = () => reject(tx.error)
        tx.oncomplete = () => {
          db.close()
          resolve()
        }
        const store = tx.objectStore('sessions')
        for (const row of rows) store.add(row)
      }
    })
  })
}

test('main screens in the active theme', async ({ page }) => {
  test.slow()
  await page.clock.setFixedTime(new Date('2026-12-11T09:00:00+05:30'))
  await page.goto('/')
  await dismissOnboarding(page)
  await expect(page.getByLabel('Brain dump')).toBeVisible()
  await seedWeekSessions(page)

  for (const route of ROUTES) {
    await page.goto(`/#/${route}`)
    await expect(page.locator('main')).toBeVisible()
    await expect(page.getByRole('heading', { name: /Something went wrong|Kuch gadbad/ })).toBeHidden()
    // Let lazy routes and image-ish SVG chunks settle without depending on
    // wall-clock animations (reduced motion is on).
    await page.waitForTimeout(400)
    await expect(page).toHaveScreenshot(`${route || 'home'}.png`, {
      animations: 'disabled',
      caret: 'hide',
      maxDiffPixelRatio: 0.002
    })
  }
})
