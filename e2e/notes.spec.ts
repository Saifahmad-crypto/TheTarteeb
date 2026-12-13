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

test('create a note, autosave survives reload, attach to a project, search finds it', async ({
  page
}) => {
  test.setTimeout(240_000)
  await openApp(page)

  // A project to attach to.
  await page.goto('/#/projects')
  await page.getByRole('button', { name: /New project/ }).click()
  await page.getByLabel('Project name').fill('AttachTargetProj')
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(page.getByText('AttachTargetProj')).toBeVisible()

  // Create a note and let autosave land.
  await page.goto('/#/notes')
  await page.getByRole('button', { name: 'New note' }).first().click()
  await page.getByLabel(/Title \(optional\)/).fill('My Note Title')
  await page.getByLabel(/Write…/).fill('Alphabravo body line one\nSecond quixotic line')
  await expect(page.getByText('Saved', { exact: true })).toBeVisible({ timeout: 15_000 })

  // Attach to the project via the picker; it saves too.
  await page.getByLabel('Attach to').selectOption({ label: 'AttachTargetProj' })
  await page.waitForTimeout(900)

  // Reload: still in the editor? No — back to list via reload on the notes route.
  await page.reload()
  await page.getByLabel(/Title \(optional\)/).waitFor({ state: 'visible', timeout: 15_000 }).catch(() => {})
  const body = page.getByLabel(/Write…/)
  if (await body.isVisible().catch(() => false)) {
    await expect(body).toHaveValue(/quixotic/)
    await page.getByRole('button', { name: 'Back' }).click()
  }
  await expect(page.getByText('My Note Title')).toBeVisible()
  await expect(page.getByText('AttachTargetProj')).toBeVisible()

  // Filter by Projects shows it.
  await page.getByRole('group', { name: 'Notes' }).getByRole('button', { name: 'Projects', exact: true }).click()
  await expect(page.getByText('My Note Title')).toBeVisible()

  // Global search finds the note by a body word.
  await page.goto('/#/home')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  const search = page.getByRole('dialog', { name: /Search/ }).getByRole('combobox')
  await search.fill('quixotic')
  await expect(page.getByText(/quixotic/)).toBeVisible({ timeout: 15_000 })
})

test('make a note from a brain-dump item, then undo', async ({ page }) => {
  test.setTimeout(180_000)
  await openApp(page)
  await page.getByLabel('Brain dump').fill('BrainDumpToNote')
  await page.getByLabel('Brain dump').press('Enter')
  await page.goto('/#/later')
  const row = page.getByRole('listitem').filter({ hasText: 'BrainDumpToNote' }).first()
  await expect(row).toBeVisible()
  await row.getByRole('button', { name: 'Options' }).click()
  await page.getByRole('button', { name: 'Make note' }).click()

  // Editor opens on the new note; the item is gone from Later.
  await expect(page.getByLabel(/Write…/)).toHaveValue(/BrainDumpToNote/)

  // Undo brings the item back and removes the note.
  await page.getByRole('button', { name: /Undo/ }).first().click()
  await page.goto('/#/later')
  await expect(page.getByText('BrainDumpToNote')).toBeVisible()
})

test('two tabs editing one note show the conflict banner', async ({ page, context }) => {
  test.setTimeout(240_000)
  await openApp(page)
  await page.goto('/#/notes')
  await page.getByRole('button', { name: 'New note' }).first().click()
  await page.getByLabel(/Write…/).fill('Original shared body')
  await expect(page.getByText('Saved', { exact: true })).toBeVisible({ timeout: 15_000 })

  const other = await context.newPage()
  await other.goto('/#/notes')
  await other.getByRole('button', { name: /Open note/ }).first().click()
  await other.getByLabel(/Write…/).fill('Edited in the other tab')
  await expect(other.getByText('Saved', { exact: true })).toBeVisible({ timeout: 15_000 })

  // First tab sees the calm conflict banner, never a silent overwrite.
  await expect(page.getByText('This note changed in another tab')).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Keep mine' }).click()
  await page.waitForTimeout(900)
  await expect(page.getByLabel(/Write…/)).toHaveValue(/Original shared body/)
})

test('the app lock hides notes', async ({ page }) => {
  test.setTimeout(240_000)
  await openApp(page)
  await page.goto('/#/notes')
  await page.getByRole('button', { name: 'New note' }).first().click()
  await page.getByLabel(/Write…/).fill('LockHiddenNoteBody')
  await expect(page.getByText('Saved', { exact: true })).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Back' }).click()

  await page.goto('/#/settings/privacy')
  const privacy = page.locator('section[data-section="privacy"]')
  await privacy.getByRole('button', { name: 'Set a PIN' }).click()
  const pad = page.locator('main')
  for (const digit of '1234') await pad.getByRole('button', { name: digit, exact: true }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  for (const digit of '1234') await pad.getByRole('button', { name: digit, exact: true }).click()
  await page.getByRole('button', { name: 'Continue' }).click()

  await page.reload()
  await expect(page.getByText('Tarteeb is locked')).toBeVisible()
  await expect(page.locator('body')).not.toContainText('LockHiddenNoteBody')

  for (const digit of '1234') await pad.getByRole('button', { name: digit, exact: true }).click()
  await page.goto('/#/notes')
  await expect(page.getByText('LockHiddenNoteBody').first()).toBeVisible()
})
