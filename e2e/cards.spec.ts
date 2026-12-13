import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

const ROUTES = ['about', 'settings']
const WIDTHS = [360, 412]
const FONT_SCALES = ['100%', '130%']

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

async function dismissWhatsNew(page: Page) {
  const dialog = page.getByRole('dialog', { name: /Naya kya hai|What.s new/i })
  if (await dialog.isVisible().catch(() => false)) {
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' }).catch(() => {})
  }
}

test('About and Settings cards grow with content at 360/412px and 100%/130% text', async ({
  page
}) => {
  test.setTimeout(240_000)
  await page.goto('/')
  await dismissOnboarding(page)
  await dismissWhatsNew(page)

  const problems: string[] = []

  for (const width of WIDTHS) {
    for (const scale of FONT_SCALES) {
      await page.setViewportSize({ width, height: 740 })
      for (const route of ROUTES) {
        await page.goto(`/#/${route}`)
        await page.locator('main').waitFor({ state: 'visible' })
        await page.evaluate((s) => {
          document.documentElement.style.fontSize = s
        }, scale)
        await page.waitForTimeout(350)

        const clipped = await page.evaluate(() => {
          const cards = Array.from(document.querySelectorAll('.paper'))
          return cards
            .filter((card) => card.scrollHeight > card.clientHeight + 1)
            .map(
              (card) =>
                `scrollHeight ${card.scrollHeight} > clientHeight ${card.clientHeight}: "${(card.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 60)}"`
            )
        })
        for (const item of clipped) problems.push(`${route} ${width}px ${scale}: clipped card ${item}`)

        // Scroll to the very bottom: the last card must sit above the
        // fixed bottom nav, and its last line must hit the card itself
        // at its tap point — not the nav or the floating + button.
        // The app scrolls inside <main>, so scroll that container.
        await page.evaluate(() => {
          const cards = Array.from(document.querySelectorAll('.paper'))
          const last = cards[cards.length - 1]
          if (!last) return
          let node: HTMLElement | null = last
          while (
            node &&
            !(
              node.scrollHeight > node.clientHeight + 1 &&
              ['auto', 'scroll'].includes(getComputedStyle(node).overflowY)
            )
          ) {
            node = node.parentElement
          }
          const scroller = node ?? document.scrollingElement
          scroller?.scrollTo({
            top: scroller.scrollHeight,
            behavior: 'instant' as ScrollBehavior
          })
        })
        await page.waitForTimeout(350)
        const tail = await page.evaluate(() => {
          const cards = Array.from(document.querySelectorAll('.paper'))
          const last = cards[cards.length - 1]
          if (!last) return { error: 'no cards found' }
          const rect = last.getBoundingClientRect()
          const nav = document.querySelector('nav')
          const navRect = nav?.getBoundingClientRect()
          const inner = last.lastElementChild?.getBoundingClientRect() ?? rect
          const x = rect.left + rect.width / 2
          const y = inner.bottom - 8
          const hit = document.elementFromPoint(x, y)
          return {
            cardBottom: Math.round(rect.bottom),
            navTop: navRect ? Math.round(navRect.top) : null,
            pointInsideCard: hit !== null && last.contains(hit),
            lastLine: (last.textContent ?? '').trim().replace(/\s+/g, ' ').slice(-40)
          }
        })
        if ('error' in tail) {
          problems.push(`${route} ${width}px ${scale}: ${tail.error}`)
        } else {
          if (tail.navTop !== null && tail.cardBottom > tail.navTop + 1) {
            problems.push(
              `${route} ${width}px ${scale}: last card bottom ${tail.cardBottom} is under nav top ${tail.navTop} ("${tail.lastLine}")`
            )
          }
          if (!tail.pointInsideCard) {
            problems.push(
              `${route} ${width}px ${scale}: last card last line is covered by nav/FAB ("${tail.lastLine}")`
            )
          }
        }
      }
    }
  }

  expect(problems.join('\n')).toBe('')
})

test('About footer shows the package.json version', async ({ page }) => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }
  await page.goto('/')
  await dismissOnboarding(page)
  await dismissWhatsNew(page)
  await page.goto('/#/about')
  await page.locator('main').waitFor({ state: 'visible' })
  const footer = page.locator('p', { hasText: 'local-first' }).last()
  await expect(footer).toContainText(`v${pkg.version}`)
  await expect(footer).not.toContainText('v6.0.0')
})
