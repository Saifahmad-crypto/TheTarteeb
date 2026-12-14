import { expect, test, type Page } from '@playwright/test'

// Same route list as a11y.spec.ts.
const ROUTES = [
  '',
  'focus',
  'week',
  'later',
  'projects',
  'learning',
  'done',
  'settings',
  'backup',
  'namaz',
  'accounts',
  'about',
  'academics',
  'eveningReview',
  'consistency',
  'refresh',
  'whatsnew',
  'timeline',
  'insights',
  'money',
  'ramadan',
  'ramadanHistory'
]

// A raw i18n key looks like a lowercase dotted token: pages.ramadan.title
const RAW_KEY = /\b[a-z][a-z0-9]*\.[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*\b/g

async function dismissOnboarding(page: Page, language: 'en' | 'hinglish') {
  const dialog = page.getByRole('dialog', { name: 'Tarteeb tutorial' })
  const shown = await dialog
    .waitFor({ state: 'visible', timeout: 4_000 })
    .then(() => true)
    .catch(() => false)
  if (!shown) return
  if (language === 'hinglish') {
    const hinglish = dialog.getByRole('button', { name: 'Hinglish' })
    if (await hinglish.isVisible().catch(() => false)) await hinglish.click()
  }

  const everything = dialog.getByRole('button', { name: /^Everything/ })
  if (await everything.isVisible().catch(() => false)) await everything.click()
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
  await dismissWeeklyPicker(page)
}

async function checkLanguage(page: Page, language: 'en' | 'hinglish') {
  test.setTimeout(300_000)
  await page.goto('/')
  await dismissOnboarding(page, language)
  await dismissWhatsNew(page)

  // One real row so content routes render text, not only empty states.
  await page.getByLabel('Brain dump').fill('Language check task')
  await page.getByLabel('Brain dump').press('Enter')

  const problems: string[] = []
  for (const route of ROUTES) {
    await page.goto(`/#/${route}`)
    await page.locator('main').waitFor({ state: 'visible' })
    await page.waitForTimeout(300)
    const text = await page.locator('body').innerText()
    for (const match of text.matchAll(RAW_KEY)) {
      const at = match.index
      const context = text.slice(Math.max(0, at - 30), at + match[0].length + 30).replace(/\s+/g, ' ')
      problems.push(`${language} /${route}: "${match[0]}" in …${context}…`)
    }
  }
  expect(problems.join('\n')).toBe('')
}

test('no raw translation keys on any route (English)', async ({ page }) => {
  await checkLanguage(page, 'en')
})

test('no raw translation keys on any route (Hinglish)', async ({ page }) => {
  await checkLanguage(page, 'hinglish')
})
