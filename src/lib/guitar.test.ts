import { describe, expect, it } from 'vitest'
import {
  catchUpIds,
  flattenCourseItems,
  metricHistory,
  metricLabels,
  minutesByWeek,
  minutesForGrade,
  minutesForItem,
  minutesForModule,
  moduleDisplayStatus,
  moduleReadyToComplete,
  nextStatus,
  parseBulkPaste,
  practiceDaysLast28,
  progressOf,
  validGuitarUrl
} from './guitar'
import type { GuitarItem, GuitarModule, PracticeLog, Session } from '../types'

function item(overrides: Partial<GuitarItem> = {}): GuitarItem {
  return {
    id: 1,
    courseId: 1,
    gradeId: null,
    moduleId: 1,
    title: 'Lesson',
    type: 'lesson',
    status: 'notStarted',
    url: '',
    targetBpm: null,
    order: 0,
    ...overrides
  }
}

function module(overrides: Partial<GuitarModule> = {}): GuitarModule {
  return {
    id: 1,
    courseId: 1,
    gradeId: null,
    title: 'Module',
    order: 0,
    done: false,
    checklist: [],
    note: '',
    ...overrides
  }
}

function session(overrides: Partial<Session> = {}): Session {
  return {
    category: 'Guitar',
    linkedTaskId: null,
    projectId: null,
    guitarItemId: 1,
    startedAt: '2026-12-13T10:00:00.000Z',
    endedAt: null,
    durationMinutes: 25,
    type: 'focus',
    completed: true,
    ...overrides
  }
}

function log(overrides: Partial<PracticeLog> = {}): PracticeLog {
  return {
    date: '2026-12-13',
    minutes: 15,
    itemId: 1,
    moduleId: null,
    bpm: null,
    metricLabel: '',
    metricValue: null,
    metricUnit: '',
    note: '',
    createdAt: '2026-12-13T11:00:00.000Z',
    ...overrides
  }
}

describe('progress weights', () => {
  it('counts Comfortable full, Practising half, Watched quarter', () => {
    const summary = progressOf([
      item({ id: 1, status: 'comfortable' }),
      item({ id: 2, status: 'practising' }),
      item({ id: 3, status: 'watched' }),
      item({ id: 4, status: 'notStarted' })
    ])
    expect(summary.total).toBe(4)
    expect(summary.earned).toBeCloseTo(1.75)
    expect(summary.percent).toBe(44)
    expect(progressOf([]).percent).toBe(0)
  })

  it('advances status in order and stops at Comfortable', () => {
    expect(nextStatus('notStarted')).toBe('watched')
    expect(nextStatus('watched')).toBe('practising')
    expect(nextStatus('practising')).toBe('comfortable')
    expect(nextStatus('comfortable')).toBe('comfortable')
  })
})

describe('module done rules', () => {
  it('ready only when all items comfortable and checklist ticked', () => {
    const m = module({ checklist: [{ id: 'a', text: 'Goal', done: true }] })
    expect(moduleReadyToComplete(m, [item({ status: 'comfortable' })])).toBe(true)
    expect(moduleReadyToComplete(m, [item({ status: 'practising' })])).toBe(false)
    expect(
      moduleReadyToComplete(module({ checklist: [{ id: 'a', text: 'Goal', done: false }] }), [
        item({ status: 'comfortable' })
      ])
    ).toBe(false)
  })

  it('display status: manual done wins, then started, else not started', () => {
    expect(moduleDisplayStatus(module({ done: true }), [])).toBe('done')
    expect(moduleDisplayStatus(module(), [item({ status: 'watched' })])).toBe('inProgress')
    expect(moduleDisplayStatus(module(), [item()])).toBe('notStarted')
    expect(
      moduleDisplayStatus(module({ checklist: [{ id: 'a', text: 'x', done: true }] }), [])
    ).toBe('inProgress')
  })
})

describe('I am here catch-up', () => {
  it('flattens in tree order and lists earlier non-comfortable items', () => {
    const grades = [{ id: 10, courseId: 1, title: 'G2', order: 1 }, { id: 9, courseId: 1, title: 'G1', order: 0 }]
    const modules = [
      module({ id: 2, gradeId: 10, order: 0 }),
      module({ id: 1, gradeId: 9, order: 0 })
    ]
    const items = [
      item({ id: 3, gradeId: 10, moduleId: 2, order: 0, status: 'notStarted' }),
      item({ id: 1, gradeId: 9, moduleId: 1, order: 0, status: 'comfortable' }),
      item({ id: 2, gradeId: 9, moduleId: 1, order: 1, status: 'watched' })
    ]
    const flat = flattenCourseItems(grades, modules, items)
    expect(flat.map((i) => i.id)).toEqual([1, 2, 3])
    expect(catchUpIds(flat, 3)).toEqual([2])
    expect(catchUpIds(flat, 1)).toEqual([])
    expect(catchUpIds(flat, 999)).toEqual([])
  })
})

describe('bulk paste parser', () => {
  it('parses headings, songs, routines and lessons; skips blanks and duplicates', () => {
    const parsed = parseBulkPaste(
      [
        'Intro lesson',
        '',
        '# Chords basics',
        'A minor shape',
        '* Wonderwall-ish song one',
        '~ Warm-up routine',
        'A minor shape',
        '# Strumming',
        'Down strum'
      ].join('\n')
    )
    expect(parsed.modules).toHaveLength(3)
    expect(parsed.modules[0].title).toBe('')
    expect(parsed.modules[0].items).toEqual([{ title: 'Intro lesson', type: 'lesson' }])
    expect(parsed.modules[1].title).toBe('Chords basics')
    expect(parsed.modules[1].items.map((i) => [i.title, i.type])).toEqual([
      ['A minor shape', 'lesson'],
      ['Wonderwall-ish song one', 'song'],
      ['Warm-up routine', 'practice']
    ])
    expect(parsed.duplicatesSkipped).toBe(1)
    expect(parsed.skippedBlank).toBe(1)
  })

  it('caps lines at 500 and truncates very long titles', () => {
    const lines = Array.from({ length: 600 }, (_, i) => `Lesson ${i}`)
    const parsed = parseBulkPaste(lines.join('\n'))
    expect(parsed.truncatedLines).toBe(true)
    expect(parsed.totalLines).toBe(500)
    const long = parseBulkPaste('x'.repeat(400))
    expect(long.modules[0].items[0].title.length).toBe(200)
  })
})

describe('minutes roll-up', () => {
  const sessions = [
    session({ guitarItemId: 1, durationMinutes: 25 }),
    session({ guitarItemId: 2, durationMinutes: 10, startedAt: '2026-12-12T10:00:00.000Z' }),
    session({ guitarItemId: 1, durationMinutes: 99, completed: false }),
    session({ guitarItemId: null, durationMinutes: 40 })
  ]
  const logs = [
    log({ itemId: 1, minutes: 15 }),
    log({ itemId: null, moduleId: 7, minutes: 5, date: '2026-12-13' })
  ]

  it('rolls item, module and grade minutes from sessions plus logs', () => {
    expect(minutesForItem(1, sessions, logs)).toBe(40)
    expect(minutesForModule(module({ id: 7 }), [item({ id: 1, moduleId: 7 }), item({ id: 2, moduleId: 8 })], sessions, logs)).toBe(45)
    expect(minutesForGrade(null, [item({ id: 1, gradeId: null }), item({ id: 2, gradeId: 3 })], sessions, logs)).toBe(40)
  })

  it('buckets minutes into the last 8 week starts (Monday start)', () => {
    const weeks = minutesByWeek(sessions, logs, '2026-12-13', 1, 8)
    expect(weeks).toHaveLength(8)
    expect(weeks[7].weekStart).toBe('2026-12-07')
    expect(weeks[7].minutes).toBe(55) // sessions 25 + 10, logs 15 + 5, all in week of Dec 7
  })

  it('counts practice days in the last 28 days', () => {
    expect(practiceDaysLast28(sessions, logs, '2026-12-13')).toBe(2)
  })
})

describe('metric history', () => {
  it('orders by date and remembers labels most-recent-first', () => {
    const logs = [
      log({ date: '2026-12-10', metricLabel: 'Chord changes', metricValue: 20, metricUnit: '/min', createdAt: '2026-12-10T10:00:00.000Z' }),
      log({ date: '2026-12-12', metricLabel: 'chord changes', metricValue: 24, metricUnit: '/min', createdAt: '2026-12-12T10:00:00.000Z' }),
      log({ date: '2026-12-11', metricLabel: 'Tempo run', metricValue: 3, createdAt: '2026-12-11T10:00:00.000Z' }),
      log({ date: '2026-12-12', metricLabel: 'Chord changes', metricValue: null, createdAt: '2026-12-12T09:00:00.000Z' })
    ]
    expect(metricHistory(logs, 'CHORD CHANGES').map((p) => p.value)).toEqual([20, 24])
    expect(metricLabels(logs)).toEqual(['chord changes', 'Tempo run'])
  })
})

describe('validGuitarUrl', () => {
  it('allows only http/https', () => {
    expect(validGuitarUrl('https://example.com/lesson')).toBe(true)
    expect(validGuitarUrl('http://example.com')).toBe(true)
    expect(validGuitarUrl('javascript:alert(1)')).toBe(false)
    expect(validGuitarUrl('ftp://x')).toBe(false)
    expect(validGuitarUrl('not a url')).toBe(false)
    expect(validGuitarUrl('')).toBe(false)
  })
})
