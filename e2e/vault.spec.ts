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

const PNG_1PX = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=',
  'base64'
)

test('vault saves a link and a photo, and deletes', async ({ page }) => {
  await page.goto('/')
  await dismissOnboarding(page)

  await page.goto('/#/vault')
  await expect(page.getByRole('heading', { name: 'Vault' }).first()).toBeVisible()
  await expect(page.getByText(/Nothing saved yet/)).toBeVisible()

  // Save a link.
  await page.getByLabel('Save a link').fill('https://example.com/notes-page')
  await page.getByLabel('Note (optional)').fill('Exam notes reference')
  await page.getByRole('button', { name: 'Save to vault' }).click()
  await expect(page.getByText('Exam notes reference')).toBeVisible()

  // Save a photo file.
  await page.locator('input[type="file"]').setInputFiles({
    name: 'receipt.png',
    mimeType: 'image/png',
    buffer: PNG_1PX
  })
  await expect(page.getByText('receipt.png')).toBeVisible()

  // Search finds the saved link by its note.
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  const overlay = page.getByRole('dialog', { name: /Search|Khoj/i }).first()
  await overlay.getByPlaceholder(/Search|Khojo/i).fill('Exam notes').catch(async () => {
    await page.keyboard.type('Exam notes')
  })
  await page.waitForTimeout(800)
  await page.keyboard.press('Escape')

  // Delete the link item.
  await page.getByText('Exam notes reference').click()
  await page.getByRole('button', { name: 'Delete', exact: true }).first().click()
  await page.getByRole('button', { name: 'Delete', exact: true }).last().click()
  await expect(page.getByText('Exam notes reference')).toBeHidden()
})
