import { describe, expect, it } from 'vitest'
import type { Exam } from '../../types'
import {
  chaptersPerDay,
  examCountdownKind,
  examDaysLeft,
  formatChaptersPerDay,
  nextExamWithin,
  pastExams,
  upcomingExams
} from './exams'

function exam(date: string, startTime = '10:00'): Exam {
  return {
    id: 1,
    subjectId: 1,
    semesterId: 1,
    kind: 'mid_sem',
    customName: null,
    date,
    startTime,
    room: null,
    notes: '',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  }
}

describe('examDaysLeft', () => {
  it('counts whole days from today to the exam date', () => {
    expect(examDaysLeft('2026-12-13', '2026-12-10')).toBe(3)
    expect(examDaysLeft('2026-12-10', '2026-12-10')).toBe(0)
    expect(examDaysLeft('2026-12-09', '2026-12-10')).toBe(-1)
  })
})

describe('examCountdownKind', () => {
  it('labels today, tomorrow, future and past around midnight', () => {
    expect(examCountdownKind('2026-12-10', '2026-12-10')).toBe('today')
    expect(examCountdownKind('2026-12-11', '2026-12-10')).toBe('tomorrow')
    expect(examCountdownKind('2026-12-12', '2026-12-10')).toBe('future')
    expect(examCountdownKind('2026-12-09', '2026-12-10')).toBe('past')
  })
})

describe('chaptersPerDay', () => {
  it('returns 0 when nothing remains', () => {
    expect(chaptersPerDay(0, 5)).toBe(0)
    expect(chaptersPerDay(0, 0)).toBe(0)
  })

  it('returns null when there is no time left', () => {
    expect(chaptersPerDay(3, 0)).toBeNull()
    expect(chaptersPerDay(3, -1)).toBeNull()
  })

  it('returns null with no syllabus chapters', () => {
    expect(chaptersPerDay(0, 5)).toBe(0)
  })

  it('divides remaining chapters by days left', () => {
    expect(chaptersPerDay(10, 4)).toBe(2.5)
    expect(chaptersPerDay(7, 2)).toBe(3.5)
  })

  it('formats whole and fractional values', () => {
    expect(formatChaptersPerDay(2)).toBe('2')
    expect(formatChaptersPerDay(2.5)).toBe('2.5')
    expect(formatChaptersPerDay(null)).toBe('—')
  })
})

describe('upcomingExams / pastExams', () => {
  const list = [exam('2026-12-09'), exam('2026-12-10'), exam('2026-12-12')]

  it('sorts upcoming by date and excludes past', () => {
    const upcoming = upcomingExams(list, '2026-12-10')
    expect(upcoming.map((e) => e.date)).toEqual(['2026-12-10', '2026-12-12'])
  })

  it('sorts past newest first', () => {
    const past = pastExams(list, '2026-12-10')
    expect(past).toHaveLength(1)
    expect(past[0].date).toBe('2026-12-09')
  })
})

describe('nextExamWithin', () => {
  const list = [
    exam('2026-12-05'),
    exam('2026-12-20'),
    exam('2026-12-28'),
    exam('2027-01-10')
  ]

  it('returns the soonest exam within the window', () => {
    expect(nextExamWithin(list, 30, '2026-12-10')?.date).toBe('2026-12-20')
  })

  it('returns null outside the window', () => {
    expect(nextExamWithin(list, 5, '2026-12-10')).toBeNull()
  })

  it('includes today', () => {
    expect(nextExamWithin(list, 0, '2026-12-05')?.date).toBe('2026-12-05')
  })
})
