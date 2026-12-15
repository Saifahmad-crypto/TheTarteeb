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

test('encrypted backup exports, rejects wrong password, previews with correct one', async ({ page }, testInfo) => {
  test.setTimeout(180_000)
  await page.goto('/')
  await dismissOnboarding(page)
  await page.goto('/#/backup')

  // Export encrypted.
  await page.getByRole('button', { name: 'Export encrypted' }).click()
  const exportModal = page.getByRole('dialog', { name: /Encrypt this backup/ })
  await expect(exportModal).toBeVisible()
  await exportModal.getByLabel('Password').fill('correct-password')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    exportModal.getByRole('button', { name: 'Download encrypted' }).click()
  ])
  const encPath = testInfo.outputPath('backup.enc.json')
  await download.saveAs(encPath)
  expect(download.suggestedFilename()).toMatch(/\.enc\.json$/)

  const jsonInput = page.locator('input[type="file"][accept*="json"]')

  // Wrong password: calm error, no preview.
  await jsonInput.setInputFiles(encPath)
  const importModal = page.getByRole('dialog', { name: /Encrypted backup/ })
  await expect(importModal).toBeVisible()
  await importModal.getByLabel('Password').fill('wrong-password')
  await importModal.getByRole('button', { name: 'Unlock backup' }).click()
  await expect(importModal.getByRole('alert')).toBeVisible()
  await importModal.getByRole('button', { name: 'Cancel' }).click()
  await expect(importModal).toBeHidden()

  // Correct password: preview dialog appears.
  await jsonInput.setInputFiles(encPath)
  await expect(importModal).toBeVisible()
  await importModal.getByLabel('Password').fill('correct-password')
  await importModal.getByRole('button', { name: 'Unlock backup' }).click()
  await expect(page.getByRole('dialog').filter({ hasText: /backup|Backup/i }).last()).toBeVisible()
})
