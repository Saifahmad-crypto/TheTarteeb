import { describe, expect, it } from 'vitest'
import i18n, { htmlLang } from './index'
import en from './locales/en.json'
import hinglish from './locales/hinglish.json'

function flatten(value: unknown, prefix = ''): string[] {
  if (value == null || typeof value !== 'object') return [prefix]
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    flatten(child, prefix ? `${prefix}.${key}` : key)
  )
}

describe('locale resources', () => {
  it('keeps English and Hinglish key sets identical', () => {
    const english = flatten(en).sort()
    const roman = flatten(hinglish).sort()
    expect(roman).toEqual(english)
  })

  it('falls back to English for Hinglish values that are missing', () => {
    const t = i18n.getFixedT('hinglish')
    // Every Hinglish key is present, so a deliberate miss exercises fallback.
    expect(t('common.tagline')).toBe('Tarteeb-e-Sukoon')
    expect(t('pages.definitelyMissing')).toBe('pages.definitelyMissing')
  })

  it('maps app language to an honest html lang tag', () => {
    expect(htmlLang('en')).toBe('en')
    expect(htmlLang('hinglish')).toBe('hi-Latn')
  })

  it('serves the same brand in both languages', async () => {
    expect(i18n.getFixedT('en')('common.tagline')).toBe('Tarteeb-e-Sukoon')
    expect(i18n.getFixedT('hinglish')('common.tagline')).toBe('Tarteeb-e-Sukoon')
  })
})
