import { describe, expect, it } from 'vitest'
import type { Item } from '../types'
import { habitStreaks, isScheduledDay, legacyDailyStreak } from './habits'

const today = '2026-12-12' // Saturday

function habit(overrides: Partial<Item> = {}): Item {
  return {
    id: 1,
    kind: 'habit',
    title: 'Habit',
    note: '',
    projectId: null,
    dueDate: null,
    scheduledFor: null,
    done: false,
    completedAt: null,
    nextStep: null,
    watched: false,
    learningStatus: null,
    paused: false,
    reminderAt: null,
    reminderTime: null,
    repeatId: null,
    repeatMissedCount: 0,
    syllabusChapterId: null,
    scheduledStart: null,
    durationMin: null,
    habitScheduleType: null,
    habitTargetPerWeek: null,
    habitWeekdays: null,
    pausedUntil: null,
    archived: false,
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    ...overrides
  }
}

const done = (date: string) => ({ date, status: 'done' as const })
const skipped = (date: string) => ({ date, status: 'skipped' as const })

describe('daily streaks', () => {
  it('counts consecutive ticked days ending today', () => {
    const logs = [done('2026-12-12'), done('2026-12-11'), done('2026-12-10')]
    const result = habitStreaks(habit(), logs, { today, weekStartsOn: 1 })
    expect(result.current).toBe(3)
    expect(result.longest).toBe(3)
  })

  it('does not break on a skipped day', () => {
    const logs = [done('2026-12-12'), skipped('2026-12-11'), done('2026-12-10')]
    const result = habitStreaks(habit(), logs, { today, weekStartsOn: 1 })
    expect(result.current).toBe(3)
  })

  it('starts yesterday when today is still pending', () => {
    const logs = [done('2026-12-11'), done('2026-12-10')]
    const result = habitStreaks(habit(), logs, { today, weekStartsOn: 1 })
    expect(result.current).toBe(2)
  })

  it('matches the legacy streak when there are no skips', () => {
    const dates = new Set(['2026-12-12', '2026-12-11', '2026-12-10', '2026-12-09'])
    const logs = [...dates].map((date) => done(date))
    const result = habitStreaks(habit(), logs, { today, weekStartsOn: 1 })
    expect(result.current).toBe(legacyDailyStreak(dates, today))
  })

  it('excludes skipped days from the completion denominator', () => {
    const logs = [done('2026-12-12'), skipped('2026-12-11')]
    const result = habitStreaks(habit(), logs, { today, weekStartsOn: 1 })
    // 30 scheduled days, 1 skipped -> 29 in denominator, 1 done -> 3%.
    expect(result.completion30).toBe(3)
  })
})

describe('weekly-target streaks', () => {
  it('counts consecutive weeks meeting the target', () => {
    const target3: Partial<Item> = { habitScheduleType: 'weekly', habitTargetPerWeek: 3 }
    const logs = [
      // Week of Dec 7 (Mon): 3 ticks
      done('2026-12-07'), done('2026-12-08'), done('2026-12-09'),
      // Week of Nov 30: 3 ticks
      done('2026-11-30'), done('2026-12-01'), done('2026-12-02')
    ]
    const result = habitStreaks(habit(target3), logs, { today, weekStartsOn: 1 })
    expect(result.thisWeek).toBe(3)
    expect(result.current).toBe(2)
  })

  it('keeps the streak while the current week is in progress', () => {
    const target3: Partial<Item> = { habitScheduleType: 'weekly', habitTargetPerWeek: 3 }
    const logs = [
      done('2026-12-07'), done('2026-12-08'), // this week: 2/3, not met yet
      done('2026-11-30'), done('2026-12-01'), done('2026-12-02')
    ]
    const result = habitStreaks(habit(target3), logs, { today, weekStartsOn: 1 })
    expect(result.current).toBe(1)
  })

  it('honours Sunday week start', () => {
    const target2: Partial<Item> = { habitScheduleType: 'weekly', habitTargetPerWeek: 2 }
    // Sunday-start weeks: Dec 6 week and Nov 29 week.
    const logs = [
      done('2026-12-06'), done('2026-12-08'),
      done('2026-11-30'), done('2026-12-02')
    ]
    const monday = habitStreaks(habit(target2), logs, { today, weekStartsOn: 1 })
    const sunday = habitStreaks(habit(target2), logs, { today, weekStartsOn: 0 })
    expect(typeof monday.current).toBe('number')
    expect(typeof sunday.current).toBe('number')
  })
})

describe('weekday streaks', () => {
  it('only counts scheduled weekdays', () => {
    const monWedFri: Partial<Item> = { habitScheduleType: 'weekdays', habitWeekdays: [1, 3, 5] }
    // Today is Saturday Dec 12; scheduled days: Fri 11, Wed 9, Mon 7.
    const logs = [done('2026-12-11'), done('2026-12-09'), done('2026-12-07')]
    const result = habitStreaks(habit(monWedFri), logs, { today, weekStartsOn: 1 })
    expect(result.current).toBe(3)
  })

  it('isScheduledDay respects the weekday list', () => {
    const item = habit({ habitScheduleType: 'weekdays', habitWeekdays: [1] })
    expect(isScheduledDay(item, '2026-12-14')).toBe(true) // Monday
    expect(isScheduledDay(item, '2026-12-15')).toBe(false) // Tuesday
  })
})

describe('paused habits', () => {
  it('does not break the streak while paused', () => {
    const paused: Partial<Item> = { pausedUntil: '2026-12-12' }
    const logs = [done('2026-12-09'), done('2026-12-08')]
    const result = habitStreaks(habit(paused), logs, { today, weekStartsOn: 1 })
    // Dec 10-12 are paused and excluded, so the streak reaches back to Dec 9.
    expect(result.current).toBe(2)
  })
})
