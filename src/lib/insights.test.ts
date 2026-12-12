import { describe, expect, it } from 'vitest'
import type { Item, Session } from '../types'
import {
  bestTimeOfDay,
  bestWeekday,
  plannedVsDone,
  sessionStats,
  taskFlow
} from './insights'

const today = '2026-12-12'

function session(overrides: Partial<Session> = {}): Session {
  return {
    id: 1,
    category: 'Study',
    linkedTaskId: null,
    projectId: null,
    startedAt: '2026-12-10T08:00:00.000Z',
    endedAt: null,
    durationMinutes: 25,
    type: 'focus',
    completed: true,
    ...overrides
  }
}

function task(overrides: Partial<Item> = {}): Item {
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
    syllabusChapterId: null,
    scheduledStart: null,
    durationMin: null,
    habitScheduleType: null,
    habitTargetPerWeek: null,
    habitWeekdays: null,
    pausedUntil: null,
    archived: false,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides
  }
}

describe('bestTimeOfDay', () => {
  it('is not ready under 10 sessions', () => {
    const card = bestTimeOfDay([session()], today, '4w')
    expect(card.ready).toBe(false)
    expect(card.have).toBe(1)
  })

  it('picks the hour with the most focus minutes', () => {
    const sessions = Array.from({ length: 12 }, (_, i) =>
      session({
        id: i,
        startedAt: `2026-12-10T${String(8 + (i % 3)).padStart(2, '0')}:00:00`,
        durationMinutes: 25
      })
    )
    const card = bestTimeOfDay(sessions, today, '4w')
    expect(card.ready).toBe(true)
    const histogram = card.data.histogram as Array<{ hour: number; minutes: number }>
    expect(histogram).toHaveLength(24)
    const best = histogram.reduce((a, b) => (b.minutes > a.minutes ? b : a))
    expect(best.hour).toBe(8)
  })

  it('handles no sessions', () => {
    const card = bestTimeOfDay([], today, 'all')
    expect(card.ready).toBe(false)
    expect(card.have).toBe(0)
  })
})

describe('bestWeekday', () => {
  it('requires both focus and task data', () => {
    const sparse = bestWeekday([], [], today, 'all')
    expect(sparse.ready).toBe(false)
  })

  it('identifies the busiest weekday by duration', () => {
    // 2026-12-07 is a Monday, 2026-12-08 Tuesday.
    const sessions = Array.from({ length: 10 }, (_, i) =>
      session({ id: i, startedAt: i < 7 ? '2026-12-07T09:00:00.000Z' : '2026-12-08T09:00:00.000Z' })
    )
    const items = Array.from({ length: 7 }, (_, i) =>
      task({ id: i + 1, done: true, completedAt: '2026-12-07T10:00:00.000Z' })
    )
    const card = bestWeekday(sessions, items, today, 'all')
    expect(card.data.bestFocusWeekday).toBe(1)
    expect(card.data.bestTasksWeekday).toBe(1)
  })
})

describe('sessionStats', () => {
  it('averages finished vs total', () => {
    const sessions = [
      session({ id: 1, durationMinutes: 25, completed: true }),
      session({ id: 2, durationMinutes: 35, completed: false }),
      session({ id: 3, durationMinutes: 60, completed: true }),
      session({ id: 4, durationMinutes: 10, completed: true }),
      session({ id: 5, durationMinutes: 20, completed: true })
    ]
    const card = sessionStats(sessions, today, 'all')
    expect(card.data.average).toBe(30)
    expect(card.data.finished).toBe(4)
  })

  it('ignores breaks', () => {
    const sessions = [session({ type: 'break', durationMinutes: 5 })]
    const card = sessionStats(sessions, today, 'all')
    expect(card.have).toBe(0)
  })
})

describe('plannedVsDone', () => {
  it('counts completed scheduled blocks', () => {
    const items = [
      task({ id: 1, scheduledStart: '2026-12-10T10:00', done: true }),
      task({ id: 2, scheduledStart: '2026-12-11T10:00', done: false }),
      task({ id: 3, scheduledStart: '2026-12-12T10:00', done: true }),
      task({ id: 4, scheduledStart: null, done: true })
    ]
    const card = plannedVsDone(items, today, 'all')
    expect(card.data.scheduled).toBe(3)
    expect(card.data.share).toBe(67)
  })

  it('is not ready without blocks', () => {
    expect(plannedVsDone([task()], today, 'all').ready).toBe(false)
  })
})

describe('taskFlow', () => {
  it('averages days to complete and counts long waiters', () => {
    const items = [
      task({ id: 1, done: true, createdAt: '2026-12-01T00:00:00.000Z', completedAt: '2026-12-08T00:00:00.000Z' }),
      task({ id: 2, done: true, createdAt: '2026-12-05T00:00:00.000Z', completedAt: '2026-12-07T00:00:00.000Z' }),
      task({ id: 3, done: false, createdAt: '2026-11-20T00:00:00.000Z' }),
      task({ id: 4, done: false, createdAt: '2026-12-10T00:00:00.000Z' }),
      task({ id: 5, done: true, createdAt: '2026-12-01T00:00:00.000Z', completedAt: '2026-12-02T00:00:00.000Z' }),
      task({ id: 6, done: true, createdAt: '2026-12-01T00:00:00.000Z', completedAt: '2026-12-03T00:00:00.000Z' }),
      task({ id: 7, done: true, createdAt: '2026-12-01T00:00:00.000Z', completedAt: '2026-12-04T00:00:00.000Z' })
    ]
    const card = taskFlow(items, today)
    expect(card.data.avgDays).toBe(3)
    expect(card.data.waiting).toBe(1)
  })
})
