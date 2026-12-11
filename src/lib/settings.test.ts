import { describe, expect, it } from 'vitest'
import { DEFAULT_ACADEMICS_REMINDERS, DEFAULT_SETTINGS, normalizeSettings } from './settings'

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

describe('settings theme', () => {
  it('defaults to system for new and missing settings', () => {
    expect(DEFAULT_SETTINGS.theme).toBe('system')
    expect(normalizeSettings({}).theme).toBe('system')
    expect(normalizeSettings(null).theme).toBe('system')
  })

  it('keeps a stored theme choice', () => {
    expect(normalizeSettings({ theme: 'light' }).theme).toBe('light')
    expect(normalizeSettings({ theme: 'dark' }).theme).toBe('dark')
    expect(normalizeSettings({ theme: 'system' }).theme).toBe('system')
  })

  it('treats old backups without a theme as system', () => {
    expect(normalizeSettings({ language: 'hinglish', focusMinutes: 50 }).theme).toBe('system')
  })

  it('falls back to system for malformed themes', () => {
    expect(normalizeSettings({ theme: 'sepia' }).theme).toBe('system')
    expect(normalizeSettings({ theme: 42 }).theme).toBe('system')
  })
})

describe('academics attendance reminders', () => {
  it('adds defaults for old settings without reminders', () => {
    const settings = normalizeSettings({ academics: { defaultAttendanceTarget: 80 } })
    expect(settings.academics.reminders).toEqual(DEFAULT_ACADEMICS_REMINDERS)
  })

  it('keeps valid values and drops invalid ones', () => {
    const settings = normalizeSettings({
      academics: {
        reminders: {
          dailyTime: '07:15',
          dailyDays: [6, 1, 1, 9, -1],
          classMinutes: 30,
          classUntil: '2027-03-31',
          sequence: 12
        }
      }
    })
    expect(settings.academics.reminders).toEqual({
      dailyTime: '07:15',
      dailyDays: [1, 6],
      classMinutes: 30,
      classUntil: '2027-03-31',
      sequence: 12
    })
  })

  it('falls back when the time, alarm choice or sequence is malformed', () => {
    const settings = normalizeSettings({
      academics: {
        reminders: {
          dailyTime: '25:99',
          dailyDays: [],
          classMinutes: 7,
          classUntil: 'tomorrow',
          sequence: -5
        }
      }
    })
    expect(settings.academics.reminders.dailyTime).toBe('18:00')
    expect(settings.academics.reminders.dailyDays).toEqual([1, 2, 3, 4, 5, 6])
    expect(settings.academics.reminders.classMinutes).toBe(10)
    expect(settings.academics.reminders.classUntil).toBeNull()
    expect(settings.academics.reminders.sequence).toBe(0)
  })
})
