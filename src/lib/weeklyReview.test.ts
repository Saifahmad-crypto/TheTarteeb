import { describe, expect, it } from 'vitest'
import {
  buildSnapshot,
  latestScheduledDate,
  overdueItems,
  reviewCardVisible,
  reviewWeekKey,
  reviewWindow,
  staleItems,
  upcomingWeekItems
} from './weeklyReview'
import type { Item, WeeklyReviewSettings } from '../types'

const SUN18: WeeklyReviewSettings = { enabled: true, day: 0, time: '18:00', includePrayer: false }

describe('review week keys', () => {
  it('finds the latest scheduled day on or before a date', () => {
    // 2026-12-13 Sunday, 14 Monday, 16 Wednesday.
    expect(latestScheduledDate('2026-12-13', 0)).toBe('2026-12-13')
    expect(latestScheduledDate('2026-12-16', 0)).toBe('2026-12-13')
    expect(latestScheduledDate('2026-12-12', 0)).toBe('2026-12-06')
  })

  it('late completion on Monday/Tuesday belongs to the scheduled Sunday week', () => {
    // Monday-start weeks: Sunday Dec 13 belongs to week of Mon Dec 7.
    expect(reviewWeekKey('2026-12-13', 1, 0)).toBe('2026-12-07')
    expect(reviewWeekKey('2026-12-14', 1, 0)).toBe('2026-12-07')
    expect(reviewWeekKey('2026-12-15', 1, 0)).toBe('2026-12-07')
    // Sunday-start weeks: same scheduled Sunday.
    expect(reviewWeekKey('2026-12-14', 0, 0)).toBe('2026-12-13')
    expect(reviewWeekKey('2026-12-15', 0, 0)).toBe('2026-12-13')
    // Done early (Saturday before) belongs to the previous scheduled week.
    expect(reviewWeekKey('2026-12-12', 1, 0)).toBe('2026-11-30')
  })
})

describe('review card visibility window', () => {
  const at = (iso: string) => new Date(iso)

  it('opens at the scheduled time and closes Tuesday end-of-day', () => {
    expect(reviewWindow(at('2026-12-13T17:00:00'), SUN18, 1).opensAt.getHours()).toBe(18)
    expect(reviewCardVisible(at('2026-12-13T17:59:00'), SUN18, 1, new Set())).toBe(false)
    expect(reviewCardVisible(at('2026-12-13T18:00:00'), SUN18, 1, new Set())).toBe(true)
    expect(reviewCardVisible(at('2026-12-14T09:00:00'), SUN18, 1, new Set())).toBe(true)
    expect(reviewCardVisible(at('2026-12-15T23:59:00'), SUN18, 1, new Set())).toBe(true)
    expect(reviewCardVisible(at('2026-12-16T00:01:00'), SUN18, 1, new Set())).toBe(false)
  })

  it('hides when disabled or already completed', () => {
    expect(reviewCardVisible(at('2026-12-13T19:00:00'), { ...SUN18, enabled: false }, 1, new Set())).toBe(false)
    expect(reviewCardVisible(at('2026-12-13T19:00:00'), SUN18, 1, new Set(['2026-12-07']))).toBe(false)
    expect(reviewCardVisible(at('2026-12-13T19:00:00'), SUN18, 1, new Set(['2026-11-30']))).toBe(true)
  })
})

function item(overrides: Partial<Item> = {}): Item {
  return {
    id: 1,
    kind: 'task',
    title: 'x',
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
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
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
    ...overrides
  } as Item
}

describe('cleanup detectors', () => {
  const today = '2026-12-14'
  it('overdue = open tasks/deadlines past due date', () => {
    const items = [
      item({ id: 1, dueDate: '2026-12-13' }),
      item({ id: 2, kind: 'deadline', dueDate: '2026-12-01' }),
      item({ id: 3, dueDate: today }),
      item({ id: 4, dueDate: '2026-12-01', done: true }),
      item({ id: 5, kind: 'habit', dueDate: '2026-12-01' })
    ]
    expect(overdueItems(items, today).map((i) => i.id)).toEqual([1, 2])
  })

  it('stale = inbox items created 14+ days ago', () => {
    const items = [
      item({ id: 1, createdAt: '2026-11-30T08:00:00.000Z' }), // exactly 14 days before Dec 14
      item({ id: 2, createdAt: '2026-12-01T08:00:00.000Z' }),
      item({ id: 3, createdAt: '2026-11-01T08:00:00.000Z', scheduledFor: today }),
      item({ id: 4, createdAt: '2026-11-01T08:00:00.000Z', projectId: 9 }),
      item({ id: 5, kind: 'project', createdAt: '2026-11-01T08:00:00.000Z' })
    ]
    expect(staleItems(items, today).map((i) => i.id)).toEqual([1])
  })
})

describe('buildSnapshot', () => {
  it('computes neutral look-back numbers from plain data', () => {
    const snapshot = buildSnapshot({
      sessions: [
        { id: 1, type: 'focus', category: 'Study', projectId: null, linkedTaskId: null, startedAt: '2026-12-07T10:00:00.000Z', durationMinutes: 50, completed: true } as never,
        { id: 2, type: 'focus', category: 'Study', projectId: null, linkedTaskId: null, startedAt: '2026-12-08T10:00:00.000Z', durationMinutes: 30, completed: true } as never,
        { id: 3, type: 'break', category: 'Study', projectId: null, linkedTaskId: null, startedAt: '2026-12-08T11:00:00.000Z', durationMinutes: 99, completed: true } as never
      ],
      items: [
        item({ id: 1, done: true, completedAt: '2026-12-09T12:00:00.000Z' }),
        item({ id: 2, done: true, completedAt: '2026-12-01T12:00:00.000Z' }),
        item({ id: 3, kind: 'project', title: 'StaleProj', updatedAt: '2026-11-20T00:00:00.000Z' })
      ],
      habitLogs: [
        { habitId: 7, date: '2026-12-07', status: 'done', note: '' },
        { habitId: 7, date: '2026-12-08', status: 'done', note: '' }
      ],
      subjects: [
        {
          id: 1, semesterId: 1, name: 'Chemistry', code: 'CH', type: 'theory', credits: 3,
          teacher: null, color: '#fff', archived: false, createdAt: '', updatedAt: '',
          attendanceTarget: 75, manualAttended: 0, manualTotal: 0, grade: null
        },
        {
          id: 2, semesterId: 1, name: 'Maths', code: 'MA', type: 'theory', credits: 3,
          teacher: null, color: '#fff', archived: false, createdAt: '', updatedAt: '',
          attendanceTarget: 75, manualAttended: 9, manualTotal: 10, grade: null
        }
      ],
      attendance: [
        { subjectId: 1, status: 'present', date: '2026-12-07' },
        { subjectId: 1, status: 'absent', date: '2026-12-08' },
        { subjectId: 1, status: 'absent', date: '2026-12-09' },
        { subjectId: 1, status: 'absent', date: '2026-12-10' }
      ] as never[],
      exams: [
        { id: 1, subjectId: 1, semesterId: 1, date: '2026-12-20', kind: 'other' } as never,
        { id: 2, subjectId: 1, semesterId: 1, date: '2027-01-05', kind: 'other' } as never
      ],
      focusGoalHistory: [
        { from: '2026-12-01', minutes: 30, weekdays: [0, 1, 2, 3, 4, 5, 6], enabled: true }
      ],
      weekStart: '2026-12-07',
      weekStartsOn: 1,
      today: '2026-12-13',
      defaultAttendanceTarget: 75,
      previousReview: { goals: [{ id: 'a', text: 'x', done: true }, { id: 'b', text: 'y', done: false }] },
      prayerLine: null
    })
    expect(snapshot.focusMinutes).toBe(80)
    expect(snapshot.tasksDone).toBe(1)
    expect(snapshot.belowTargetSubjects).toEqual(['Chemistry'])
    expect(snapshot.examsNext14Days).toBe(1)
    expect(snapshot.staleProjects).toBe(1)
    expect(snapshot.lastWeekGoalsDone).toBe(1)
    expect(snapshot.lastWeekGoalsTotal).toBe(2)
    // Goal 30: Dec 7 (50m) met, Dec 8 (30m) met, other days 0.
    expect(snapshot.goalMetDays).toBe(2)
  })

  it('lists next-7-days deadlines and exams inclusively', () => {
    const items = [
      item({ id: 1, kind: 'deadline', dueDate: '2026-12-14' }),
      item({ id: 2, kind: 'deadline', dueDate: '2026-12-20' }),
      item({ id: 3, kind: 'deadline', dueDate: '2026-12-21' }),
      item({ id: 4, kind: 'deadline', dueDate: '2026-12-15', done: true })
    ]
    const exams = [
      { id: 1, subjectId: 1, semesterId: 1, date: '2026-12-18', kind: 'other' },
      { id: 2, subjectId: 1, semesterId: 1, date: '2026-12-25', kind: 'other' }
    ] as never[]
    const soon = upcomingWeekItems(items, exams, '2026-12-14', 7)
    expect(soon.deadlines.map((i) => i.id)).toEqual([1, 2])
    expect(soon.exams.map((e) => e.id)).toEqual([1])
  })
})
