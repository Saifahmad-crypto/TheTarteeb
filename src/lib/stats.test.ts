import { beforeAll, describe, expect, it } from 'vitest'
import type { Item, Session } from '../types'
import i18n from '../i18n'
import {
  bestDayIndex,
  buildWeekSummary,
  categoryTotals,
  compareFocus,
  formatDelta,
  formatMinutes,
  habitStreak,
  habitWeekCompletion,
  minutesByDay,
  shiftWeek,
  stuckProjects,
  weekRangeFor
} from './stats'

function session(overrides: Partial<Session> = {}): Session {
  return {
    category: 'Study',
    linkedTaskId: null,
    projectId: null,
    startedAt: new Date(2026, 11, 8, 10, 0, 0).toISOString(),
    endedAt: null,
    durationMinutes: 25,
    type: 'focus',
    completed: true,
    ...overrides
  }
}

function item(overrides: Partial<Item> = {}): Item {
  return {
    id: 1,
    kind: 'project',
    title: 'Physics lab file',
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
    createdAt: new Date(2026, 11, 1, 9, 0, 0).toISOString(),
    updatedAt: new Date(2026, 11, 1, 9, 0, 0).toISOString(),
    ...overrides
  }
}

describe('week boundaries', () => {
  it('uses Monday as the default week start', () => {
    const range = weekRangeFor('2026-12-09', 1)
    expect(range.start).toBe('2026-12-07')
    expect(range.end).toBe('2026-12-13')
    expect(range.days).toHaveLength(7)
  })

  it('keeps Sunday inside the week that started Monday', () => {
    expect(weekRangeFor('2026-12-13', 1).start).toBe('2026-12-07')
  })

  it('honours a Sunday week start', () => {
    const range = weekRangeFor('2026-12-09', 0)
    expect(range.start).toBe('2026-12-06')
    expect(range.end).toBe('2026-12-12')
  })

  it('shifts between weeks', () => {
    expect(shiftWeek('2026-12-09', -1, 1)).toBe('2026-11-30')
    expect(shiftWeek('2026-12-09', 0, 1)).toBe('2026-12-07')
  })
})

describe('focus comparisons', () => {
  const current = weekRangeFor('2026-12-09', 1)
  const previous = weekRangeFor('2026-11-30', 1)

  it('compares this week with last week', () => {
    const sessions = [
      session({ durationMinutes: 25 }),
      session({ durationMinutes: 35 }),
      session({ startedAt: new Date(2026, 10, 30, 10, 0, 0).toISOString(), durationMinutes: 45 })
    ]
    expect(compareFocus(sessions, current.days, previous.days)).toEqual({
      current: 60,
      previous: 45,
      delta: 15
    })
  })

  it('ignores break sessions and groups minutes by day', () => {
    const sessions = [
      session({ durationMinutes: 30 }),
      session({ durationMinutes: 30 }),
      session({ type: 'break', durationMinutes: 10 }),
      session({ startedAt: new Date(2026, 11, 9, 10, 0, 0).toISOString(), durationMinutes: 20 })
    ]
    const values = minutesByDay(sessions, current.days)
    expect(values[1]).toBe(60) // Tuesday
    expect(values[2]).toBe(20) // Wednesday
    expect(values.reduce((sum, value) => sum + value, 0)).toBe(80)
    expect(bestDayIndex(values)).toBe(1)
    expect(bestDayIndex([0, 0, 0, 0, 0, 0, 0])).toBeNull()
  })

  it('breaks focus time down by category', () => {
    const totals = categoryTotals(
      [
        session({ category: 'Study', durationMinutes: 30 }),
        session({ category: 'Web', durationMinutes: 10 })
      ],
      ['Study', 'Guitar', 'Web', 'Skills']
    )
    expect(totals).toEqual([
      { category: 'Study', minutes: 30, percent: 75 },
      { category: 'Guitar', minutes: 0, percent: 0 },
      { category: 'Web', minutes: 10, percent: 25 },
      { category: 'Skills', minutes: 0, percent: 0 }
    ])
  })
})

describe('habit streaks', () => {
  it('counts consecutive days ending today', () => {
    const dates = new Set(['2026-12-08', '2026-12-09', '2026-12-10'])
    expect(habitStreak(dates, '2026-12-10')).toBe(3)
  })

  it('survives until today is missed (counts from yesterday)', () => {
    const dates = new Set(['2026-12-08', '2026-12-09'])
    expect(habitStreak(dates, '2026-12-10')).toBe(2)
  })

  it('calculates weekly completion percentage', () => {
    const days = weekRangeFor('2026-12-10', 1).days
    const result = habitWeekCompletion(new Set(['2026-12-07', '2026-12-08', '2026-12-10']), days)
    expect(result.ticked).toBe(3)
    expect(result.total).toBe(7)
    expect(result.percent).toBe(43)
  })
})

describe('stuck projects', () => {
  it('finds projects with no task or focus activity in 7 days', () => {
    const project = item({ id: 1, title: 'Physics lab file' })
    const fresh = item({ id: 2, title: 'Final year project', createdAt: new Date(2026, 11, 9).toISOString() })
    const task = item({
      id: 10,
      kind: 'task',
      projectId: 2,
      done: true,
      completedAt: new Date(2026, 11, 9, 12).toISOString()
    })
    const stuck = stuckProjects([project, fresh], [task], [], '2026-12-10')
    expect(stuck.map((entry) => entry.title)).toEqual(['Physics lab file'])
    expect(stuck[0].days).toBe(9)
  })

  it('counts a recent focus session as activity', () => {
    const project = item({ id: 1 })
    const sessions = [
      session({ projectId: 1, startedAt: new Date(2026, 11, 9, 18).toISOString() })
    ]
    expect(stuckProjects([project], [], sessions, '2026-12-10')).toEqual([])
  })
})

describe('formatting + summary', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('hinglish')
  })

  it('formats minutes and deltas', () => {
    expect(formatMinutes(0)).toBe('0 min')
    expect(formatMinutes(45)).toBe('45m')
    expect(formatMinutes(130)).toBe('2h 10m')
    expect(formatDelta(130)).toBe('+2h 10m')
    expect(formatDelta(-45)).toBe('-45m')
    expect(formatDelta(0)).toBe('0 min')
  })

  it('builds a plain Hinglish summary', () => {
    const summary = buildWeekSummary({
      focusMinutes: 60,
      doneCount: 2,
      categories: [
        { category: 'Web', minutes: 40, percent: 67 },
        { category: 'Study', minutes: 20, percent: 33 }
      ],
      bestDayLabel: 'Wednesday',
      focusProjectTitle: 'Final year project',
      focusProjectMinutes: 30,
      stuck: [{ id: 1, title: 'Physics lab file', days: 7, lastActivity: '2026-12-03' }]
    })
    expect(summary).toContain('Is hafte 1h focus kiya.')
    expect(summary).toContain('Sabse zyada Web (40m).')
    expect(summary).toContain('Best din: Wednesday.')
    expect(summary).toContain('Physics lab file 7 din se atki hui hai.')
  })

  it('returns a friendly empty summary', () => {
    expect(
      buildWeekSummary({
        focusMinutes: 0,
        doneCount: 0,
        categories: [],
        bestDayLabel: null,
        focusProjectTitle: null,
        focusProjectMinutes: 0,
        stuck: []
      })
    ).toContain('koi focus ya done kaam nahi')
  })

  it('adds the namaz line only when the caller passes it', () => {
    const base = {
      focusMinutes: 60,
      doneCount: 1,
      categories: [],
      bestDayLabel: null,
      focusProjectTitle: null,
      focusProjectMinutes: 0,
      stuck: []
    }
    expect(buildWeekSummary(base)).not.toContain('Namaz')

    const withNamaz = buildWeekSummary({
      ...base,
      namaz: { marked: 28, total: 35, streak: 4 }
    })
    expect(withNamaz).toContain('Namaz 28/35 mark hui, 4 din ka streak.')
  })

  it('builds English summaries for zero, one and many items', async () => {
    await i18n.changeLanguage('en')
    const base = {
      focusMinutes: 60,
      doneCount: 0,
      categories: [],
      bestDayLabel: null,
      focusProjectTitle: null,
      focusProjectMinutes: 0,
      stuck: []
    }
    expect(
      buildWeekSummary({ ...base, focusMinutes: 0 })
    ).toBe('No focus or finished work this week yet. Start one small session.')
    expect(buildWeekSummary({ ...base, doneCount: 1 })).toContain('1 thing got done.')
    expect(buildWeekSummary({ ...base, doneCount: 3 })).toContain('3 things got done.')
    expect(buildWeekSummary({ ...base, focusMinutes: 130 })).toContain('You focused for 2h 10m this week.')
    await i18n.changeLanguage('hinglish')
  })
})
