import { describe, expect, it } from 'vitest'
import { pickBanner, pickContextualCards, type ContextualInput } from './homeContextual'
import { DEFAULT_HOME_LAYOUT, moveHomeCard, normalizeHomeLayout, reorderHomeCard } from './homeLayout'
import { normalizeSettings } from './settings'

const base: ContextualInput = {
  eveningDue: false,
  weeklyVisible: false,
  examSoon: false,
  ramadanActive: false,
  guitarStep: false,
  tidyVisible: false,
  hideContextualUntil: {},
  today: '2026-12-14'
}

describe('contextual card selector', () => {
  it('returns nothing when nothing applies', () => {
    expect(pickContextualCards(base)).toEqual([])
  })

  it('caps at two cards in priority order', () => {
    const picked = pickContextualCards({
      ...base,
      eveningDue: true,
      weeklyVisible: true,
      examSoon: true,
      ramadanActive: true,
      guitarStep: true,
      tidyVisible: true
    })
    expect(picked).toEqual(['eveningReview', 'weeklyReview'])
  })

  it('skips hidden-for-today cards and fills from lower priority', () => {
    const picked = pickContextualCards({
      ...base,
      eveningDue: true,
      examSoon: true,
      guitarStep: true,
      hideContextualUntil: { eveningReview: '2026-12-14' }
    })
    expect(picked).toEqual(['exam', 'guitar'])
  })

  it('shows a card again the next day', () => {
    const picked = pickContextualCards({
      ...base,
      eveningDue: true,
      hideContextualUntil: { eveningReview: '2026-12-13' }
    })
    expect(picked).toEqual(['eveningReview'])
  })
})

describe('banner priority', () => {
  const none = { dbError: false, backupDue: false, updateAvailable: false, tipVisible: false, demo: false }

  it('picks dbError first, then backup, update, tip', () => {
    expect(pickBanner({ ...none, dbError: true, backupDue: true })).toBe('dbError')
    expect(pickBanner({ ...none, backupDue: true, updateAvailable: true })).toBe('backup')
    expect(pickBanner({ ...none, updateAvailable: true, tipVisible: true })).toBe('update')
    expect(pickBanner({ ...none, tipVisible: true })).toBe('tip')
    expect(pickBanner(none)).toBeNull()
  })

  it('suppresses every banner in demo mode', () => {
    expect(pickBanner({ dbError: true, backupDue: true, updateAvailable: true, tipVisible: true, demo: true })).toBeNull()
  })
})

describe('home layout', () => {
  it('defaults to the spec order with nothing hidden', () => {
    expect(normalizeSettings({}).homeLayout).toEqual(DEFAULT_HOME_LAYOUT)
    expect(normalizeHomeLayout(null)).toEqual(DEFAULT_HOME_LAYOUT)
  })

  it('keeps a stored order/hidden set and fills missing cards', () => {
    const layout = normalizeHomeLayout({ order: ['habits', 'todaysThree'], hidden: ['namaz', 'bogus'] })
    expect(layout.order).toEqual(['habits', 'todaysThree', 'deadlines', 'namaz'])
    expect(layout.hidden).toEqual(['namaz'])
  })

  it('moves cards up and down without leaving the list', () => {
    const order = [...DEFAULT_HOME_LAYOUT.order]
    expect(moveHomeCard(order, 'deadlines', -1)).toEqual(['deadlines', 'todaysThree', 'habits', 'namaz'])
    expect(moveHomeCard(order, 'todaysThree', -1)).toEqual(order)
    expect(moveHomeCard(order, 'namaz', 1)).toEqual(order)
  })

  it('reorders by drag target without duplicating cards', () => {
    const order = [...DEFAULT_HOME_LAYOUT.order]
    expect(reorderHomeCard(order, 'namaz', 'todaysThree')).toEqual(['namaz', 'todaysThree', 'deadlines', 'habits'])
    expect(reorderHomeCard(order, 'deadlines', 'habits')).toEqual(['todaysThree', 'habits', 'deadlines', 'namaz'])
    expect(reorderHomeCard(order, 'habits', 'habits')).toEqual(order)
  })

  it('keeps only well-formed hide dates', () => {
    const layout = normalizeHomeLayout({
      hideContextualUntil: { exam: '2026-12-14', guitar: 'soon', tidy: 42 }
    })
    expect(layout.hideContextualUntil).toEqual({ exam: '2026-12-14' })
  })
})
