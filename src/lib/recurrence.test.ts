import { describe, expect, it } from 'vitest'
import type { Recurrence } from '../types'
import { nextOccurrence, nextOccurrences } from './recurrence'

function recurrence(overrides: Partial<Recurrence> = {}): Recurrence {
  return {
    type: 'daily',
    interval: 1,
    weekdays: [],
    monthDay: null,
    endDate: null,
    title: 'Task',
    note: '',
    projectId: null,
    reminderTime: null,
    active: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  }
}

describe('nextOccurrence — daily', () => {
  it('adds the interval in days after the due date', () => {
    expect(nextOccurrence('2026-01-10', recurrence())).toBe('2026-01-11')
    expect(nextOccurrence('2026-01-10', recurrence({ interval: 3 }))).toBe('2026-01-13')
  })

  it('works across month and year boundaries', () => {
    expect(nextOccurrence('2026-01-31', recurrence())).toBe('2026-02-01')
    expect(nextOccurrence('2026-12-31', recurrence())).toBe('2027-01-01')
  })

  it('still schedules from the due date when completed late', () => {
    // Completed on the 20th for a due date on the 10th -> next is the 11th.
    expect(nextOccurrence('2026-01-10', recurrence())).toBe('2026-01-11')
  })
})

describe('nextOccurrence — weekly', () => {
  it('moves to the next matching weekday', () => {
    // 2026-01-10 is a Saturday; next Monday is the 12th.
    expect(nextOccurrence('2026-01-10', recurrence({ type: 'weekly', weekdays: [1] }))).toBe('2026-01-12')
    // Sunday (0) + Friday (5) from Saturday -> tomorrow is Sunday the 11th.
    expect(nextOccurrence('2026-01-10', recurrence({ type: 'weekly', weekdays: [0, 5] }))).toBe('2026-01-11')
  })

  it('falls back to any day when no weekday is chosen', () => {
    expect(nextOccurrence('2026-01-10', recurrence({ type: 'weekly', weekdays: [] }))).toBe('2026-01-11')
  })

  it('stays within a week of the due date', () => {
    const next = nextOccurrence('2026-01-10', recurrence({ type: 'weekly', weekdays: [6] }))
    expect(next).toBe('2026-01-17')
  })
})

describe('nextOccurrence — monthly', () => {
  it('uses the same day next month', () => {
    expect(nextOccurrence('2026-01-15', recurrence({ type: 'monthly', monthDay: 15 }))).toBe('2026-02-15')
  })

  it('clamps to the last day of a shorter month', () => {
    expect(nextOccurrence('2026-01-31', recurrence({ type: 'monthly', monthDay: 31 }))).toBe('2026-02-28')
    expect(nextOccurrence('2026-02-28', recurrence({ type: 'monthly', monthDay: 31 }))).toBe('2026-03-31')
    expect(nextOccurrence('2028-01-31', recurrence({ type: 'monthly', monthDay: 31 }))).toBe('2028-02-29')
  })

  it('returns null when no day of month is set', () => {
    expect(nextOccurrence('2026-01-15', recurrence({ type: 'monthly', monthDay: null }))).toBeNull()
  })
})

describe('nextOccurrence — every N days / weeks', () => {
  it('multiplies the interval', () => {
    expect(nextOccurrence('2026-01-10', recurrence({ type: 'every_n_days', interval: 5 }))).toBe('2026-01-15')
    expect(nextOccurrence('2026-01-10', recurrence({ type: 'every_n_weeks', interval: 2 }))).toBe('2026-01-24')
  })

  it('treats a zero interval as 1', () => {
    expect(nextOccurrence('2026-01-10', recurrence({ type: 'every_n_days', interval: 0 }))).toBe('2026-01-11')
  })
})

describe('nextOccurrence — end date', () => {
  it('allows the last day and stops after it', () => {
    const rec = recurrence({ interval: 1, endDate: '2026-01-12' })
    expect(nextOccurrence('2026-01-10', rec)).toBe('2026-01-11')
    expect(nextOccurrence('2026-01-11', rec)).toBe('2026-01-12')
    expect(nextOccurrence('2026-01-12', rec)).toBeNull()
  })
})

describe('nextOccurrences', () => {
  it('generates a limited future list', () => {
    const dates = nextOccurrences('2026-01-01', recurrence(), 3)
    expect(dates).toEqual(['2026-01-02', '2026-01-03', '2026-01-04'])
  })

  it('stops at the end date', () => {
    const dates = nextOccurrences('2026-01-01', recurrence({ endDate: '2026-01-03' }), 10)
    expect(dates).toEqual(['2026-01-02', '2026-01-03'])
  })

  it('returns an empty list for an impossible recurrence', () => {
    expect(nextOccurrences('2026-01-01', recurrence({ type: 'monthly', monthDay: null }))).toEqual([])
  })
})
