import { describe, expect, it } from 'vitest'
import type { HabitLog, Item, NamazLog } from '../types'
import { buildHeatmap, quantileLevels, intensityFor, weekStartOf } from './heatmap'

const today = '2026-12-12'

function item(overrides: Partial<Item> = {}): Item {
  return {
    id: 1,
    kind: 'task',
    title: 'Task',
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
    scheduledStart: null,
    durationMin: null,
    habitScheduleType: null,
    habitTargetPerWeek: null,
    habitWeekdays: null,
    pausedUntil: null,
    archived: false,
    syllabusChapterId: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides
  }
}

function habitLog(habitId: number, date: string): HabitLog {
  return { id: habitId, habitId, date, note: '', status: 'done' as const }
}

function namazLog(date: string, prayer: string): NamazLog {
  return {
    id: `${date}:${prayer}`,
    date,
    prayer: prayer as NamazLog['prayer'],
    status: 'ontime',
    markedAt: `${date}T05:00:00.000Z`
  }
}

function findDay(data: ReturnType<typeof buildHeatmap>, date: string) {
  for (const week of data.weeks) {
    const day = week.days.find((d) => d.date === date)
    if (day) return day
  }
  return undefined
}

const options = { metric: 'tasks' as const, weekCount: 12, weekStartsOn: 1, today }

describe('quantileLevels', () => {
  it('returns 5 levels from data distribution', () => {
    const levels = quantileLevels([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(levels).toHaveLength(5)
    expect(levels[0]).toBeLessThan(levels[4])
  })

  it('returns zeros for empty data', () => {
    expect(quantileLevels([])).toEqual([0, 0, 0, 0, 0])
  })

  it('handles a single value', () => {
    expect(quantileLevels([5])).toEqual([5, 5, 5, 5, 5])
  })
})

describe('intensityFor', () => {
  it('maps values to 0-4 based on levels', () => {
    const levels = [2, 4, 6, 8, 10]
    expect(intensityFor(0, levels)).toBe(0)
    expect(intensityFor(1, levels)).toBe(1)
    expect(intensityFor(3, levels)).toBe(1)
    expect(intensityFor(5, levels)).toBe(1)
    expect(intensityFor(7, levels)).toBe(2)
    expect(intensityFor(9, levels)).toBe(3)
    expect(intensityFor(10, levels)).toBe(4)
  })
})

describe('weekStartOf', () => {
  it('respects Monday start', () => {
    // 2026-12-12 is a Saturday; Monday of that week is 2026-12-07.
    expect(weekStartOf('2026-12-12', 1)).toBe('2026-12-07')
  })

  it('respects Sunday start', () => {
    expect(weekStartOf('2026-12-12', 0)).toBe('2026-12-06')
  })
})

describe('buildHeatmap tasks metric', () => {
  it('aggregates completed tasks per day', () => {
    const items = [
      item({ id: 1, done: true, completedAt: '2026-12-10T10:00:00.000Z' }),
      item({ id: 2, done: true, completedAt: '2026-12-10T11:00:00.000Z' }),
      item({ id: 3, done: true, completedAt: '2026-12-11T09:00:00.000Z' })
    ]
    const data = buildHeatmap({ items, habitLogs: [], namazLogs: [] }, options)
    expect(findDay(data, '2026-12-10')?.value).toBe(2)
    expect(findDay(data, '2026-12-11')?.value).toBe(1)
  })

  it('ignores incomplete tasks', () => {
    const data = buildHeatmap({ items: [item()], habitLogs: [], namazLogs: [] }, options)
    expect(data.totalValue).toBe(0)
    expect(data.currentStreak).toBe(0)
  })

  it('returns an empty structure with no data', () => {
    const data = buildHeatmap({ items: [], habitLogs: [], namazLogs: [] }, options)
    expect(data.weeks).toHaveLength(12)
    expect(data.weeks[0].days).toHaveLength(7)
    expect(data.totalValue).toBe(0)
    expect(data.longestStreak).toBe(0)
    expect(data.weeks.every((w) => w.days.every((d) => !d.hasData))).toBe(true)
  })
})

describe('buildHeatmap habits metric', () => {
  it('normalizes habit logs to completion %', () => {
    const logs = [habitLog(1, '2026-12-10'), habitLog(2, '2026-12-10'), habitLog(1, '2026-12-11')]
    const data = buildHeatmap(
      { items: [], habitLogs: logs, namazLogs: [] },
      { ...options, metric: 'habits' }
    )
    expect(findDay(data, '2026-12-10')?.value).toBe(100)
    expect(findDay(data, '2026-12-11')?.value).toBe(50)
  })
})

describe('buildHeatmap namaz metric', () => {
  it('counts namaz logs per day', () => {
    const logs = [namazLog('2026-12-10', 'fajr'), namazLog('2026-12-10', 'dhuhr'), namazLog('2026-12-11', 'fajr')]
    const data = buildHeatmap(
      { items: [], habitLogs: [], namazLogs: logs },
      { ...options, metric: 'namaz' }
    )
    expect(findDay(data, '2026-12-10')?.value).toBe(2)
    expect(findDay(data, '2026-12-11')?.value).toBe(1)
  })

  it('requires all 5 prayers for the namaz streak', () => {
    const full = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map((p) => namazLog('2026-12-12', p))
    const partial = [namazLog('2026-12-11', 'fajr')]
    const data = buildHeatmap(
      { items: [], habitLogs: [], namazLogs: [...full, ...partial] },
      { ...options, metric: 'namaz' }
    )
    expect(data.currentStreak).toBe(1)
  })
})

describe('buildHeatmap focus metric', () => {
  it('sums focus session minutes per day', () => {
    const sessions = [
      { id: 1, category: 'Study', linkedTaskId: null, projectId: null, startedAt: '2026-12-10T09:00:00.000Z', endedAt: null, durationMinutes: 25, type: 'focus' as const, completed: true },
      { id: 2, category: 'Study', linkedTaskId: null, projectId: null, startedAt: '2026-12-10T10:00:00.000Z', endedAt: null, durationMinutes: 25, type: 'focus' as const, completed: true },
      { id: 3, category: 'Study', linkedTaskId: null, projectId: null, startedAt: '2026-12-11T10:00:00.000Z', endedAt: null, durationMinutes: 30, type: 'break' as const, completed: true }
    ]
    const data = buildHeatmap(
      { items: [], habitLogs: [], namazLogs: [], sessions },
      { ...options, metric: 'focus' }
    )
    expect(findDay(data, '2026-12-10')?.value).toBe(50)
    expect(findDay(data, '2026-12-11')?.value).toBe(0)
  })
})

describe('buildHeatmap streaks', () => {
  it('counts a 3-day task streak ending today', () => {
    const items = [
      item({ id: 1, done: true, completedAt: '2026-12-10T10:00:00.000Z' }),
      item({ id: 2, done: true, completedAt: '2026-12-11T10:00:00.000Z' }),
      item({ id: 3, done: true, completedAt: '2026-12-12T10:00:00.000Z' })
    ]
    const data = buildHeatmap({ items, habitLogs: [], namazLogs: [] }, options)
    expect(data.currentStreak).toBe(3)
    expect(data.longestStreak).toBe(3)
  })
})

describe('buildHeatmap week structure', () => {
  it('returns the requested number of weeks of 7 days each', () => {
    const data = buildHeatmap({ items: [], habitLogs: [], namazLogs: [] }, options)
    expect(data.weeks).toHaveLength(12)
    expect(data.weeks[0].days).toHaveLength(7)
    expect(data.weeks[0].weekStart).toBeDefined()
  })

  it('respects weekStartsOn for the first day', () => {
    const data = buildHeatmap(
      { items: [], habitLogs: [], namazLogs: [] },
      { ...options, weekCount: 1, weekStartsOn: 0 }
    )
    expect(data.weeks[0].days[0].date).toBe('2026-12-06')
  })
})
