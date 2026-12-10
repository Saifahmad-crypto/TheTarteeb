import { expect, test, type Page } from '@playwright/test'

async function dismissOnboarding(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Tarteeb tutorial' })
  const shown = await dialog
    .waitFor({ state: 'visible', timeout: 4_000 })
    .then(() => true)
    .catch(() => false)
  if (shown) {
    await dialog.getByRole('button', { name: 'Skip', exact: true }).click()
    await expect(dialog).toBeHidden()
  }
}

async function openApp(page: Page) {
  await page.goto('/')
  await dismissOnboarding(page)
  await expect(page.getByLabel('Brain dump')).toBeVisible()
}

async function navigate(page: Page, label: string) {
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: label }).click()
}

test('brain dump → project → Today’s 3 → done → backup → clear → restore', async ({ page }, testInfo) => {
  await openApp(page)

  // 1. Create a project.
  await navigate(page, 'Projects')
  await page.getByRole('button', { name: /Naya project/ }).click()
  await page.getByPlaceholder('Jaise: Final year project').fill('Smoke project')
  await page.getByPlaceholder('Sabse chhota agla kadam…').fill('Pehla kadam')
  await page.getByRole('button', { name: 'Project banao', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Smoke project' })).toBeVisible()

  // 2. Brain dump a task.
  await navigate(page, 'Ghar')
  await page.getByLabel('Brain dump').fill('Smoke task')
  await page.getByLabel('Brain dump').press('Enter')

  // 3. Move it into the project from Later.
  await navigate(page, 'Later')
  const taskRow = page.getByRole('listitem').filter({ hasText: 'Smoke task' }).first()
  await expect(taskRow).toBeVisible()
  await taskRow.getByRole('button', { name: 'Options' }).click()
  await page.getByRole('dialog', { name: 'Isko kya banana hai?' }).getByRole('button', { name: /Smoke project/ }).click()
  await expect(page.getByRole('dialog', { name: 'Isko kya banana hai?' })).toBeHidden()

  // 4. Add to Today's 3.
  await taskRow.getByRole('button', { name: 'Aaj', exact: true }).click()
  await navigate(page, 'Ghar')
  const todayRow = page.getByRole('listitem').filter({ hasText: 'Smoke task' }).first()
  await expect(todayRow).toBeVisible()

  // 5. Mark done and check the Done log.
  await todayRow.getByRole('button', { name: 'Ho gaya' }).click()
  await page.waitForTimeout(600)
  await navigate(page, 'Done')
  await expect(page.getByText('Smoke task')).toBeVisible()

  // 6. Export, clear, import.
  await page.getByRole('button', { name: 'More pages' }).click()
  await page.getByRole('dialog', { name: 'More' }).getByRole('button', { name: /^Settings/ }).click()
  await expect(page.getByText('Last backup:')).toBeVisible()

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Export backup/ }).click()
  ])
  const backupPath = testInfo.outputPath('tarteeb-backup.json')
  await download.saveAs(backupPath)
  expect(download.suggestedFilename()).toMatch(/^tarteeb-backup-\d{4}-\d{2}-\d{2}\.json$/)

  await page.getByRole('button', { name: /Delete all data/ }).click()
  await page.getByRole('button', { name: 'Haan, sab delete' }).click()
  await expect(page.getByText('Sab data delete ho gaya.')).toBeVisible()
  await dismissOnboarding(page)

  await page.locator('input[type="file"]').setInputFiles(backupPath)
  await expect(page.getByRole('dialog', { name: 'Import preview' })).toBeVisible()
  await page.getByRole('button', { name: 'Haan, import karo' }).click()
  await expect(page.getByText(/import ho gaye/)).toBeVisible()

  await navigate(page, 'Done')
  await expect(page.getByText('Smoke task')).toBeVisible()

  // 7. Undo the import once — the snapshot was taken before import.
  await page.getByRole('button', { name: 'More pages' }).click()
  await page.getByRole('dialog', { name: 'More' }).getByRole('button', { name: /^Settings/ }).click()
  await page.getByRole('button', { name: /Undo import/ }).click()
  await page.getByRole('button', { name: 'Haan, undo karo' }).click()
  await expect(page.getByText(/Undo ho gaya/)).toBeVisible()
  await dismissOnboarding(page)
  await navigate(page, 'Done')
  await expect(page.getByText('Smoke task')).toBeHidden()
})

test('tutorial shows once and can be replayed from Settings', async ({ page }) => {
  await page.goto('/')
  const dialog = page.getByRole('dialog', { name: 'Tarteeb tutorial' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: /Aage/ }).click()
  await dialog.getByRole('button', { name: /Aage/ }).click()
  await dialog.getByRole('button', { name: 'Samajh gaya' }).click()
  await expect(dialog).toBeHidden()

  await page.reload()
  await expect(page.getByLabel('Brain dump')).toBeVisible()
  await expect(dialog).toBeHidden()

  await page.getByRole('button', { name: 'More pages' }).click()
  await page.getByRole('dialog', { name: 'More' }).getByRole('button', { name: /^Settings/ }).click()
  await page.getByRole('button', { name: /Tutorial dobara dekho/ }).click()
  await expect(dialog).toBeVisible()
})

test('foreign or corrupt backup is rejected without changing data', async ({ page }, testInfo) => {
  await openApp(page)
  await page.getByLabel('Brain dump').fill('Safe task')
  await page.getByLabel('Brain dump').press('Enter')

  await page.getByRole('button', { name: 'More pages' }).click()
  await page.getByRole('dialog', { name: 'More' }).getByRole('button', { name: /^Settings/ }).click()

  const foreign = testInfo.outputPath('not-tarteeb.json')
  await import('node:fs').then((fs) => fs.writeFileSync(foreign, JSON.stringify({ app: 'other', items: [] })))
  await page.locator('input[type="file"]').setInputFiles(foreign)
  await expect(page.getByRole('alert')).toContainText('Tarteeb ka backup nahi lagta')

  await navigate(page, 'Later')
  await expect(page.getByText('Safe task')).toBeVisible()
})

test('pomodoro starts, pauses and resets', async ({ page }) => {
  await page.goto('/#/focus')
  await dismissOnboarding(page)
  await expect(page.getByRole('heading', { name: 'Ek waqt, ek kaam.' })).toBeVisible()

  await page.getByRole('button', { name: 'Focus shuru karo' }).click()
  await expect(page.getByRole('button', { name: 'Timer pause karo' })).toBeVisible()
  await page.getByRole('button', { name: 'Timer pause karo' }).click()
  await expect(page.getByRole('button', { name: 'Timer resume karo' })).toBeVisible()
  await page.getByRole('button', { name: 'Timer reset karo' }).click()
  await expect(page.getByRole('button', { name: 'Focus shuru karo' })).toBeVisible()
})

test('app reloads fully offline after the first load', async ({ page, context }) => {
  await openApp(page)
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await expect(page.getByLabel('Brain dump')).toBeVisible()

  await context.setOffline(true)
  try {
    await page.reload({ waitUntil: 'load' })
    await expect(page.getByLabel('Brain dump')).toBeVisible()
    for (const route of ['focus', 'week', 'later', 'projects', 'learning', 'done', 'settings', 'namaz', 'accounts', 'about']) {
      await page.goto(`/#/${route}`)
      await expect(page.locator('main')).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Kuch gadbad ho gayi' })).toBeHidden()
    }
  } finally {
    await context.setOffline(false)
  }
})
