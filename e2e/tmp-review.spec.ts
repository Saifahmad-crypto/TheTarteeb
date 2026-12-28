import { expect, test, type Page } from '@playwright/test'

const OUT = 'C:/Users/saif4/AppData/Local/Temp/opencode/review'

async function dismiss(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Tarteeb tutorial' })
  const shown = await dialog.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false)
  if (!shown) return
  const english = dialog.getByRole('button', { name: /^English/ })
  if (await english.isVisible().catch(() => false)) await english.click()
  await page.waitForTimeout(300)
  const everything = dialog.getByRole('button', { name: /^Everything/ })
  if (await everything.isVisible().catch(() => false)) await everything.click()
  await dialog.getByRole('button', { name: 'Skip', exact: true }).click()
  await expect(dialog).toBeHidden()
}

async function shoot(page: Page, kind: 'desktop' | 'mobile', theme: 'light' | 'dark') {
  test.setTimeout(90_000)
  await page.setViewportSize(kind === 'desktop' ? { width: 1280, height: 800 } : { width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: theme })
  await page.addInitScript((t) => {
    localStorage.setItem('tarteeb.theme', t)
    localStorage.setItem('tarteeb.onboardingDone', '1')
  }, theme)
  await page.goto('/#/')
  await dismiss(page)
  await page.waitForTimeout(1200)
  const probe = await page.evaluate(() => {
    const nav = document.querySelector('nav')
    const main = document.querySelector('main')
    const nr = nav?.getBoundingClientRect()
    const mr = main?.getBoundingClientRect()
    return {
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      nav: nr ? { x: nr.x, y: nr.y, width: nr.width, height: nr.height, right: nr.right, bottom: nr.bottom } : null,
      mainX: mr?.x ?? null,
      navBg: nav ? getComputedStyle(nav).backgroundColor : null,
      navBlur: nav ? getComputedStyle(nav).backdropFilter : null,
    }
  })
  console.log(kind, theme, JSON.stringify(probe))
  await page.screenshot({ path: `${OUT}/${kind}-${theme}.png` })
}

test('review screenshots + probes', async ({ page }) => {
  await shoot(page, 'desktop', 'light')
  await shoot(page, 'desktop', 'dark')
  await shoot(page, 'mobile', 'light')
  await shoot(page, 'mobile', 'dark')
})

test('route transition samples + reduced motion', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' })
  await page.goto('/#/')
  await dismiss(page)
  await page.waitForTimeout(600)

  const sample = () => page.evaluate(() => {
    const main = document.querySelector('main')
    const layer = main?.firstElementChild as HTMLElement | null
    const cs = layer ? getComputedStyle(layer) : null
    return {
      text: (layer?.textContent ?? '').slice(0, 40),
      opacity: cs?.opacity ?? null,
      transform: cs?.transform ?? null,
      layers: main?.children.length ?? null,
    }
  })
  console.log('before', JSON.stringify(await sample()))
  await page.getByRole('button', { name: /^Plan/ }).click()
  for (let i = 0; i < 5; i++) {
    await page.waitForTimeout(70)
    console.log('sample', i, JSON.stringify(await sample()))
  }
  await page.waitForTimeout(800)
  console.log('after', JSON.stringify(await sample()))
  await page.screenshot({ path: `${OUT}/desktop-after-route.png` })

  // Reduced motion: OS-level
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByRole('button', { name: /^Home/ }).click()
  await page.waitForTimeout(80)
  console.log('reduced samples', JSON.stringify(await sample()))
  await page.waitForTimeout(400)
  console.log('reduced after', JSON.stringify(await sample()))
})
