import { describe, expect, it } from 'vitest'
import {
  appendGoalChange,
  goalEntryForDate,
  goalMetDays,
  goalMinutesForDate,
  isGoalMet,
  weekdayOf
} from './focusGoal'
import type { FocusGoalEntry } from '../types'

const ENTRY = (from: string, minutes: number, weekdays: number[], enabled = true): FocusGoalEntry => ({
  from,
  minutes,
  weekdays,
  enabled
})

describe('focus goal history', () => {
  it('looks up the latest entry effective on or before the date', () => {
    const history = [ENTRY('2026-01-01', 30, [0, 1, 2, 3, 4, 5, 6]), ENTRY('2026-02-01', 60, [1, 2, 3, 4, 5])]
    expect(goalEntryForDate(history, '2026-01-15')?.minutes).toBe(30)
    expect(goalEntryForDate(history, '2026-02-01')?.minutes).toBe(60)
    expect(goalEntryForDate(history, '2025-12-31')).toBeNull()
    expect(goalMinutesForDate([], '2026-01-15')).toBeNull()
  })

  it('filters by weekday using the calendar date, in any timezone', () => {
    // 2026-12-13 is a Sunday, 2026-12-14 a Monday.
    expect(weekdayOf('2026-12-13')).toBe(0)
    expect(weekdayOf('2026-12-14')).toBe(1)
    const history = [ENTRY('2026-12-01', 45, [1, 2, 3, 4, 5])]
    expect(goalMinutesForDate(history, '2026-12-13')).toBeNull()
    expect(goalMinutesForDate(history, '2026-12-14')).toBe(45)
  })

  it('a goal changed mid-day applies from that day and not before', () => {
    let history = appendGoalChange([], { enabled: true, minutes: 30, weekdays: [0, 1, 2, 3, 4, 5, 6] }, '2026-03-01')
    history = appendGoalChange(history, { enabled: true, minutes: 90, weekdays: [0, 1, 2, 3, 4, 5, 6] }, '2026-03-10')
    // Mar 9 still judged by the old 30-minute goal; Mar 10 by the new 90.
    expect(isGoalMet(history, '2026-03-09', 45)).toBe(true)
    expect(isGoalMet(history, '2026-03-10', 45)).toBe(false)
    expect(isGoalMet(history, '2026-03-10', 90)).toBe(true)
  })

  it('same-day changes replace instead of stacking', () => {
    let history = appendGoalChange([], { enabled: true, minutes: 30, weekdays: [1] }, '2026-03-01')
    history = appendGoalChange(history, { enabled: true, minutes: 120, weekdays: [2] }, '2026-03-01')
    expect(history).toHaveLength(1)
    expect(history[0].minutes).toBe(120)
  })

  it('disabling the goal stops it applying from that day on', () => {
    let history = appendGoalChange([], { enabled: true, minutes: 30, weekdays: [0, 1, 2, 3, 4, 5, 6] }, '2026-03-01')
    history = appendGoalChange(history, { enabled: false, minutes: 30, weekdays: [0, 1, 2, 3, 4, 5, 6] }, '2026-03-05')
    expect(goalMinutesForDate(history, '2026-03-04')).toBe(30)
    expect(goalMinutesForDate(history, '2026-03-05')).toBeNull()
  })

  it('counts met days across a period with changing goals', () => {
    const history = [
      ENTRY('2026-03-01', 30, [0, 1, 2, 3, 4, 5, 6]),
      ENTRY('2026-03-03', 60, [0, 1, 2, 3, 4, 5, 6])
    ]
    const days = [
      { date: '2026-03-01', minutes: 30 },
      { date: '2026-03-02', minutes: 10 },
      { date: '2026-03-03', minutes: 45 },
      { date: '2026-03-04', minutes: 75 }
    ]
    expect(goalMetDays(history, days)).toBe(2)
  })

  it('midnight boundary: the entry applies at the start of its from-date', () => {
    const history = [ENTRY('2026-01-01', 10, [4])] // 2026-01-01 is a Thursday (4)
    expect(weekdayOf('2026-01-01')).toBe(4)
    expect(goalMinutesForDate(history, '2026-01-01')).toBe(10)
    expect(goalMinutesForDate(history, '2025-12-31')).toBeNull()
  })
})
