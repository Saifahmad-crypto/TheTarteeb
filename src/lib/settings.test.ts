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

describe('phase 17a settings compatibility', () => {
  it('17a-shaped settings (no focus goal / badge fields) gain safe defaults', () => {
    // Shape as stored by Phase 17a: no focusGoal, focusGoalHistory or appBadge.
    const settings = normalizeSettings({
      language: 'hinglish',
      theme: 'dark',
      focusMinutes: 50,
      celebrations: { enabled: false, lastThreeDate: '2026-12-01' }
    })
    expect(settings.language).toBe('hinglish')
    expect(settings.theme).toBe('dark')
    expect(settings.focusMinutes).toBe(50)
    expect(settings.focusGoal).toEqual({ enabled: false, minutes: 60, weekdays: [0, 1, 2, 3, 4, 5, 6] })
    expect(settings.focusGoalHistory).toEqual([])
    expect(settings.appBadge).toBe(false)
    expect(settings.celebrations.goalMetDate).toBeNull()
  })

  it('sanitizes malformed goal fields from old or hand-edited backups', () => {
    const settings = normalizeSettings({
      focusGoal: { enabled: true, minutes: 99999, weekdays: [1, 1, 9, -1, 'x'] },
      focusGoalHistory: [
        { from: '2026-01-01', minutes: 45, weekdays: [2], enabled: true },
        { from: 'not-a-date', minutes: 10, weekdays: [1], enabled: true },
        'garbage'
      ],
      appBadge: 'yes'
    })
    expect(settings.focusGoal.minutes).toBe(1440)
    expect(settings.focusGoal.weekdays).toEqual([1])
    expect(settings.focusGoalHistory).toHaveLength(1)
    expect(settings.appBadge).toBe(false)
  })
})
