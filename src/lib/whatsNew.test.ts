import { describe, expect, it } from 'vitest'
import { WHATS_NEW, shouldShowWhatsNew, whatsNewBullets, whatsNewFor } from './whatsNew'

describe('WHATS_NEW data', () => {
  it('has both languages with identical bullet counts', () => {
    for (const entry of WHATS_NEW) {
      expect(entry.en.length).toBe(entry.hinglish.length)
      expect(entry.en.length).toBeGreaterThanOrEqual(3)
      expect(entry.en.length).toBeLessThanOrEqual(5)
    }
  })

  it('covers the versions since Phase 9a', () => {
    const versions = WHATS_NEW.map((entry) => entry.version)
    expect(versions).toContain('6.1.0')
    expect(versions).toContain('7.1.0')
  })

  it('returns bullets in the requested language', () => {
    expect(whatsNewBullets('7.1.0', 'en')[0]).toContain('Smart quick add')
    expect(whatsNewBullets('7.1.0', 'hinglish')[0]).toContain('Smart quick add')
    expect(whatsNewFor('7.1.0')?.bullets.length).toBeGreaterThan(0)
  })
})

describe('shouldShowWhatsNew', () => {
  it('shows once per version', () => {
    expect(shouldShowWhatsNew('6.4.0', '7.1.0', false)).toBe(true)
    expect(shouldShowWhatsNew('7.1.0', '7.1.0', false)).toBe(false)
  })

  it('never shows on a fresh install', () => {
    expect(shouldShowWhatsNew(null, '7.1.0', true)).toBe(false)
  })

  it('does not show for unknown versions', () => {
    expect(shouldShowWhatsNew('6.0.0', '9.9.9', false)).toBe(false)
  })

  it('does not show when no version was ever seen (fresh install)', () => {
    expect(shouldShowWhatsNew(null, '7.1.0', false)).toBe(false)
  })
})
