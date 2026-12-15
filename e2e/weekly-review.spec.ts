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

test('weekly review end to end on a mocked Sunday evening', async ({ page }) => {
  test.setTimeout(240_000)
  // Sunday 2026-12-13, 18:30 — inside the default review window (Sun 18:00 → Tue 23:59).
  await page.clock.install({ time: new Date('2026-12-13T18:30:00'), shouldAdvanceTime: true })

  await page.goto('/')
  await dismissOnboarding(page)

  // A project for the plan step.
  await page.goto('/#/projects')
  await page.getByRole('button', { name: /New project/ }).click()
  await page.getByLabel('Project name').fill('ReviewProj')
  await page.getByRole('button', { name: 'Create project' }).click()
  await expect(page.getByText('ReviewProj')).toBeVisible()

  // The home card appears inside the window.
  await page.goto('/#/home')
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.getByRole('button', { name: /Start review/ }).click()

  await expect(page.getByText('Look back', { exact: true })).toBeVisible()
  await expect(page.getByText(/Focus this week/)).toBeVisible()

  // Reflect: answer one prompt and save it as a note.
  await page.getByLabel('What went well?').fill('Finished the schema work')
  await page.getByRole('button', { name: 'Save as note' }).first().click()
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible({ timeout: 15_000 })

  // Plan: pick the focus project and add a goal.
  await page.getByRole('button', { name: 'ReviewProj' }).click()
  await page.getByRole('button', { name: 'Add goal' }).click()
  await page.getByLabel('Goal 1').fill('Ship the notes editor')
  await page.getByLabel('Goal 1').press('Tab')

  // Finish: calm confirmation, no confetti machinery needed to assert.
  await page.getByRole('button', { name: /Finish review/ }).click()
  await expect(page.getByText('Review complete')).toBeVisible({ timeout: 15_000 })

  // The saved reflect answer is a real note now.
  await page.goto('/#/notes')
  await expect(page.getByText('Finished the schema work').first()).toBeVisible()

  // Home card disappears once the week is completed.
  await page.goto('/#/home')
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect(page.getByRole('button', { name: /Start review/ })).toHaveCount(0)

  // Hafta shows this week's goals with ticks.
  await page.goto('/#/week')
  await expect(page.getByLabel('Ship the notes editor')).toBeVisible()
  await page.getByLabel('Ship the notes editor').click()
  await expect(page.getByLabel('Ship the notes editor')).toBeChecked()

  // History lists the completed review and its answers stay editable.
  await page.goto('/#/weeklyReview')
  await expect(page.getByText('Past reviews', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /2026-12-07|2026-12-13/ }).first().click()
  await expect(
    page.getByRole('listitem').filter({ hasText: '2026-12-07' }).getByLabel('What went well?')
  ).toHaveValue(/Finished the schema work/)
})
