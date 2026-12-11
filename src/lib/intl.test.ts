import { beforeAll, describe, expect, it } from 'vitest'
import i18n from '../i18n'
import { INTL_LOCALE, formatTime, plural } from './intl'

beforeAll(async () => {
  await i18n.changeLanguage('en')
})

describe('Intl helpers', () => {
  it('uses the Indian English locale', () => {
    expect(INTL_LOCALE).toBe('en-IN')
  })

  it('pluralises 0, 1 and many for "day left"', () => {
    expect(plural('dates.daysLeft', 0)).toBe('0 days left')
    expect(plural('dates.daysLeft', 1)).toBe('1 day left')
    expect(plural('dates.daysLeft', 3)).toBe('3 days left')
  })

  it('respects 12h and 24h time formats', () => {
    const afternoon = new Date(Date.UTC(2026, 0, 1, 13, 5))
    expect(formatTime(afternoon, { hour12: true, timeZone: 'UTC' })).toBe('1:05 pm')
    expect(formatTime(afternoon, { hour12: false, timeZone: 'UTC' })).toBe('13:05')
  })
})
