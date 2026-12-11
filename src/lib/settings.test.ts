import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, normalizeSettings } from './settings'

describe('settings language', () => {
  it('defaults to English for new and missing settings', () => {
    expect(DEFAULT_SETTINGS.language).toBe('en')
    expect(normalizeSettings({}).language).toBe('en')
    expect(normalizeSettings(null).language).toBe('en')
  })

  it('keeps a stored Hinglish choice', () => {
    expect(normalizeSettings({ language: 'hinglish' }).language).toBe('hinglish')
  })

  it('falls back to English for unknown or malformed languages', () => {
    expect(normalizeSettings({ language: 'fr' }).language).toBe('en')
    expect(normalizeSettings({ language: 42 }).language).toBe('en')
  })
})
