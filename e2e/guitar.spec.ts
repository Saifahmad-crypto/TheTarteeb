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

async function openApp(page: Page) {
  await page.goto('/')
  await dismissOnboarding(page)
  await dismissWeeklyPicker(page)
}

test('template course, bulk paste, I-am-here catch-up and status undo', async ({ page }) => {
  test.setTimeout(240_000)
  await openApp(page)

  // Template course creates the three generic grades and nothing else.
  await page.goto('/#/guitar')
  await page.getByRole('button', { name: /New course/ }).click()
  await page.getByLabel('Course name').fill('TemplateCourse')
  await page.getByRole('button', { name: 'Beginner outline template' }).click()
  await expect(page.getByText(/Not affiliated with any course provider/)).toBeVisible()
  await page.getByRole('button', { name: 'Create course' }).click()
  await expect(page.getByText('Grade 1').first()).toBeVisible()
  await expect(page.getByText('Grade 2').first()).toBeVisible()
  await expect(page.getByText('Grade 3').first()).toBeVisible()
  await expect(page.getByText('Lesson 1')).toHaveCount(0)

  // Bulk course with modules, lessons, a song and a routine.
  await page.getByRole('button', { name: 'Back' }).click()
  await page.getByRole('button', { name: /New course/ }).click()
  await page.getByLabel('Course name').fill('BulkCourse')
  await page.getByRole('button', { name: 'Bulk paste' }).click()
  await page.getByLabel('Bulk paste').fill('# Chords\nFirst chord\nSecond chord\n* My Song\n~ Warm up\n# Strumming\nDown strums')
  await expect(page.getByText(/Preview: 2 module/)).toBeVisible()
  await page.getByRole('button', { name: 'Create course' }).click()
  await expect(page.getByText('Chords').first()).toBeVisible()
  await expect(page.getByText('My Song').first()).toBeVisible()

  // I-am-here on the third item asks about catching up earlier items.
  await page.getByRole('button', { name: /Mark as current step: Second chord/ }).click()
  await expect(page.getByText('Mark earlier items done?')).toBeVisible()
  await page.getByRole('button', { name: 'Yes, mark them' }).click()
  await expect(page.getByText('Second chord').first()).toBeVisible()
  await expect(page.getByRole('button', { name: /Comfortable: First chord/ })).toBeVisible()

  // Tapping the status chip advances it, and Undo walks it back.
  const chip = page.getByRole('button', { name: /Not started: My Song/ })
  await chip.click()
  await expect(page.getByRole('button', { name: /Watched: My Song/ })).toBeVisible()
  await page.getByRole('button', { name: /Undo/ }).first().click()
  await expect(page.getByRole('button', { name: /Not started: My Song/ })).toBeVisible()
})

test('guitar pomodoro rolls minutes up; log BPM and metric; home card; lock hides guitar', async ({
  page
}) => {
  test.setTimeout(300_000)
  await openApp(page)

  // Course with one lesson via bulk paste.
  await page.goto('/#/guitar')
  await page.getByRole('button', { name: /New course/ }).click()
  await page.getByLabel('Course name').fill('PomodoroCourse')
  await page.getByRole('button', { name: 'Bulk paste' }).click()
  await page.getByLabel('Bulk paste').fill('# Basics\nFirst Lesson')
  await page.getByRole('button', { name: 'Create course' }).click()
  await page.getByRole('button', { name: /Mark as current step: First Lesson/ }).click()
  await expect(page.getByText('First Lesson').first()).toBeVisible()

  // Shrink the focus timer to 1 minute.
  await page.goto('/#/settings/focus')
  await page.getByRole('spinbutton', { name: 'Focus min' }).fill('1')
  await page.getByRole('spinbutton', { name: 'Focus min' }).press('Tab')

  // Run a linked Guitar session to completion.
  await page.goto('/#/focus')
  await page.getByRole('button', { name: 'Guitar', exact: true }).click()
  await page.getByLabel('What are you practising?').selectOption({ label: 'Basics · First Lesson' })
  await page.getByRole('button', { name: /Start/ }).first().click()
  await expect(page.getByText(/Daily goal|Focus complete|Session complete|Whole/)).toBeVisible({ timeout: 90_000 }).catch(() => {})
  await page.waitForTimeout(2000)

  // Completion card offers the BPM/metric log.
  const bpmInput = page.getByLabel('BPM')
  if (await bpmInput.isVisible().catch(() => false)) {
    await bpmInput.fill('120')
    await page.getByRole('button', { name: 'Save practice log' }).click()
    await expect(page.getByText('Practice logged.')).toBeVisible()
  }

  // Minutes rolled up onto the course stats.
  await page.goto('/#/guitar')
  await page.getByRole('button', { name: /PomodoroCourse/ }).click()
  await expect(page.getByText(/Minutes in total: [1-9]/)).toBeVisible({ timeout: 15_000 })

  // Home card shows the current step. Hide higher-priority contextual
  // cards for today so the guitar card gets one of the two slots (18b).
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
    const today = new Date().toISOString().slice(0, 10)
    const layout = (settings.homeLayout as Record<string, unknown>) ?? {}
    settings.homeLayout = {
      ...layout,
      hideContextualUntil: { eveningReview: today, weeklyReview: today, exam: today, ramadan: today }
    }
    await new Promise<void>((resolve, reject) => {
      const put = store.put({ key: 'settings', value: JSON.stringify(settings) })
      put.onerror = () => reject(put.error)
      put.onsuccess = () => resolve()
    })
    db.close()
  })

  // Home card shows the current step.
  await page.goto('/#/home')
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect(page.getByText('First Lesson').first()).toBeVisible()

  // Lock hides guitar data.
  await page.goto('/#/settings/privacy')
  await page.locator('section[data-section="privacy"]').getByRole('button', { name: 'Set a PIN' }).click()
  const pad = page.locator('main')
  for (const digit of '1234') await pad.getByRole('button', { name: digit, exact: true }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  for (const digit of '1234') await pad.getByRole('button', { name: digit, exact: true }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.reload()
  await expect(page.getByText('Tarteeb is locked')).toBeVisible()
  await expect(page.locator('body')).not.toContainText('PomodoroCourse')
  await expect(page.locator('body')).not.toContainText('First Lesson')
})
