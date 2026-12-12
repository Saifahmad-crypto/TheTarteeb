import { describe, expect, it } from 'vitest'
import {
  aggregateDay,
  buildMonthGrid,
  indicatorOverflow,
  shiftMonth,
  truncateIndicators
} from './monthGrid'

describe('buildMonthGrid', () => {
  it('builds whole weeks starting Monday', () => {
    // December 2026 starts Tuesday.
    const grid = buildMonthGrid(2026, 11, 1, '2026-12-13')
    expect(grid.weeks.length === 5 || grid.weeks.length === 6).toBe(true)
    expect(grid.weeks[0]).toHaveLength(7)
    // Monday-start: first cell is 2026-11-30 (Monday).
    expect(grid.weeks[0][0].date).toBe('2026-11-30')
  })

  it('starts Sunday when weekStartsOn is 0', () => {
    const grid = buildMonthGrid(2026, 11, 0, '2026-12-13')
    // Sunday-start: first cell for Dec 2026 (starts Tue) is Nov 29 (Sunday).
    expect(grid.weeks[0][0].date).toBe('2026-11-29')
  })

  it('marks today', () => {
    const grid = buildMonthGrid(2026, 11, 1, '2026-12-13')
    const todayCell = grid.weeks.flat().find((cell) => cell.isToday)
    expect(todayCell?.date).toBe('2026-12-13')
  })

  it('distinguishes in-month days', () => {
    const grid = buildMonthGrid(2026, 11, 1, '2026-12-13')
    const inMonth = grid.weeks.flat().filter((cell) => cell.inMonth)
    expect(inMonth).toHaveLength(31) // December has 31 days
  })

  it('handles February in a leap year (2028)', () => {
    const grid = buildMonthGrid(2028, 1, 1, '2028-02-01')
    const inMonth = grid.weeks.flat().filter((cell) => cell.inMonth)
    expect(inMonth).toHaveLength(29)
  })

  it('handles February in a non-leap year (2026)', () => {
    const grid = buildMonthGrid(2026, 1, 1, '2026-02-01')
    expect(grid.weeks.flat().filter((cell) => cell.inMonth)).toHaveLength(28)
  })
})

describe('shiftMonth', () => {
  it('moves across year boundaries', () => {
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, month: 11 })
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month: 0 })
  })
})

describe('aggregateDay', () => {
  it('counts deadlines, exams and scheduled tasks', () => {
    const date = '2026-12-13'
    const items = [
      { dueDate: date, scheduledStart: null },
      { dueDate: null, scheduledStart: `${date}T10:00` },
      { dueDate: date, scheduledStart: `${date}T11:00` },
      { dueDate: '2026-12-14', scheduledStart: null }
    ]
    const exams = [{ date }, { date: '2026-12-14' }]
    const result = aggregateDay(date, items, exams)
    expect(result.deadlines).toBe(2)
    expect(result.scheduled).toBe(2)
    expect(result.exams).toBe(1)
    expect(result.hasExam).toBe(true)
    expect(result.total).toBe(5)
  })

  it('returns zeros for an empty day', () => {
    expect(aggregateDay('2026-12-13', [], [])).toEqual({
      deadlines: 0,
      exams: 0,
      scheduled: 0,
      hasExam: false,
      total: 0
    })
  })
})

describe('truncateIndicators', () => {
  it('shows at most three kinds, exams first', () => {
    const result = truncateIndicators({ deadlines: 1, exams: 2, scheduled: 3, hasExam: true, total: 6 }, 3)
    expect(result).toHaveLength(3)
    expect(result[0].kind).toBe('exam')
  })

  it('drops the least important kind when over the cap', () => {
    const result = truncateIndicators({ deadlines: 1, exams: 1, scheduled: 1, hasExam: true, total: 3 }, 2)
    expect(result.map((r) => r.kind)).toEqual(['exam', 'deadline'])
  })

  it('computes the overflow count', () => {
    expect(indicatorOverflow({ deadlines: 1, exams: 1, scheduled: 1, hasExam: true, total: 3 }, 2)).toBe(1)
    expect(indicatorOverflow({ deadlines: 0, exams: 0, scheduled: 0, hasExam: false, total: 0 }, 3)).toBe(0)
  })
})
