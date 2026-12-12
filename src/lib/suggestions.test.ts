import { describe, expect, it } from 'vitest'
import type { Exam, Item, SyllabusChapter } from '../types'
import { suggestTop3, SUGGEST_WEIGHTS, type SuggestState } from './suggestions'

const today = '2026-12-10'
const createdToday = '2026-12-10T00:00:00.000Z'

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
    createdAt: createdToday,
    updatedAt: createdToday,
    ...overrides
  }
}

function baseState(overrides: Partial<SuggestState> = {}): SuggestState {
  return {
    items: [],
    projects: [],
    subjects: [],
    slots: [],
    syllabusChapters: [],
    exams: [],
    today,
    todayThreeIds: new Set(),
    dismissedIds: new Set(),
    focusProjectId: null,
    ...overrides
  }
}

describe('suggestTop3 scoring', () => {
  it('ranks overdue highest', () => {
    const overdue = item({ id: 1, dueDate: '2026-12-09', title: 'Overdue' })
    const in2 = item({ id: 2, dueDate: '2026-12-12', title: 'In 2 days' })
    const s = suggestTop3(baseState({ items: [overdue, in2] }))
    expect(s.map((x) => x.item.title)).toEqual(['Overdue', 'In 2 days'])
    expect(s[0].score).toBeGreaterThan(s[1].score)
  })

  it('due today beats due within 2 days', () => {
    const dueToday = item({ id: 1, dueDate: today, title: 'Today' })
    const in2 = item({ id: 2, dueDate: '2026-12-12', title: 'In 2 days' })
    const s = suggestTop3(baseState({ items: [in2, dueToday] }))
    expect(s[0].item.title).toBe('Today')
    expect(s[0].reason).toBe('dueToday')
  })

  it('recurring today stacks recurringToday on top of dueToday', () => {
    const recurring = item({ id: 1, repeatId: 5, dueDate: today, title: 'Repeat' })
    const s = suggestTop3(baseState({ items: [recurring] }))
    expect(s[0].reason).toBe('dueToday')
    expect(s[0].score).toBe(SUGGEST_WEIGHTS.dueToday + SUGGEST_WEIGHTS.recurringToday)
  })

  it('exam within 7 days scores for linked task', () => {
    const chapter: SyllabusChapter = {
      id: 1,
      unitId: 1,
      subjectId: 9,
      semesterId: 1,
      title: 'Ch',
      note: '',
      status: 'not_started',
      order: 0,
      createdAt: createdToday,
      updatedAt: createdToday
    }
    const exam: Exam = {
      id: 1,
      subjectId: 9,
      semesterId: 1,
      kind: 'mid_sem',
      customName: null,
      date: '2026-12-15',
      startTime: null,
      room: null,
      notes: '',
      createdAt: createdToday,
      updatedAt: createdToday
    }
    const task = item({ id: 1, syllabusChapterId: 1, title: 'Revise' })
    const s = suggestTop3(baseState({ items: [task], syllabusChapters: [chapter], exams: [exam] }))
    expect(s[0].reason).toBe('examWithin7Days')
    expect(s[0].score).toBe(SUGGEST_WEIGHTS.examWithin7Days)
  })

  it('exam farther than 7 days does not score', () => {
    const chapter: SyllabusChapter = {
      id: 1,
      unitId: 1,
      subjectId: 9,
      semesterId: 1,
      title: 'Ch',
      note: '',
      status: 'not_started',
      order: 0,
      createdAt: createdToday,
      updatedAt: createdToday
    }
    const exam: Exam = {
      id: 1,
      subjectId: 9,
      semesterId: 1,
      kind: 'mid_sem',
      customName: null,
      date: '2026-12-20',
      startTime: null,
      room: null,
      notes: '',
      createdAt: createdToday,
      updatedAt: createdToday
    }
    const task = item({ id: 1, syllabusChapterId: 1, title: 'Revise' })
    const s = suggestTop3(baseState({ items: [task], syllabusChapters: [chapter], exams: [exam] }))
    expect(s).toHaveLength(0)
  })

  it('focus project next step scores 45', () => {
    const project = item({ id: 1, kind: 'project', nextStep: 'Draft', paused: false })
    const s = suggestTop3(baseState({ items: [project], focusProjectId: 1 }))
    expect(s[0].reason).toBe('focusProject')
    expect(s[0].score).toBe(SUGGEST_WEIGHTS.focusProject)
  })

  it('active learning queue item scores 20', () => {
    const learning = item({ id: 1, kind: 'learning', learningStatus: 'active' })
    const s = suggestTop3(baseState({ items: [learning] }))
    expect(s[0].reason).toBe('learningQueue')
    expect(s[0].score).toBe(SUGGEST_WEIGHTS.learningQueue)
  })

  it('excludes completed, habits, already in Today 3, and dismissed', () => {
    const done = item({ id: 1, done: true, dueDate: today })
    const habit = item({ id: 2, kind: 'habit', dueDate: today })
    const inThree = item({ id: 3, dueDate: today })
    const dismissed = item({ id: 4, dueDate: today })
    const s = suggestTop3(
      baseState({
        items: [done, habit, inThree, dismissed],
        todayThreeIds: new Set([3]),
        dismissedIds: new Set([4])
      })
    )
    expect(s).toHaveLength(0)
  })

  it('excludes paused projects unless focus project', () => {
    const paused = item({ id: 1, kind: 'project', nextStep: 'x', paused: true })
    const focus = item({ id: 2, kind: 'project', nextStep: 'y', paused: true })
    const s = suggestTop3(baseState({ items: [paused, focus], focusProjectId: 2 }))
    expect(s.map((x) => x.item.id)).toEqual([2])
  })
})

describe('suggestTop3 variety and tie-breaks', () => {
  it('at most 2 from the same subject when diverse candidates exist', () => {
    const subjA: SyllabusChapter = {
      id: 1,
      unitId: 1,
      subjectId: 9,
      semesterId: 1,
      title: 'ChA',
      note: '',
      status: 'not_started',
      order: 0,
      createdAt: createdToday,
      updatedAt: createdToday
    }
    const subjB: SyllabusChapter = {
      id: 2,
      unitId: 2,
      subjectId: 10,
      semesterId: 1,
      title: 'ChB',
      note: '',
      status: 'not_started',
      order: 0,
      createdAt: createdToday,
      updatedAt: createdToday
    }
    // 4 from subject A, 1 from subject B -> cap picks 2 from A + 1 from B
    const items = [1, 2, 3, 4, 5].map((i) =>
      item({
        id: i,
        title: `T${i}`,
        syllabusChapterId: i <= 4 ? 1 : 2,
        dueDate: today
      })
    )
    const s = suggestTop3(baseState({ items, syllabusChapters: [subjA, subjB] }))
    expect(s).toHaveLength(3)
    const fromA = s.filter((x) => x.item.syllabusChapterId === 1).length
    expect(fromA).toBe(2)
  })

  it('fills slots ignoring cap when fewer diverse candidates exist', () => {
    const chapter: SyllabusChapter = {
      id: 1,
      unitId: 1,
      subjectId: 9,
      semesterId: 1,
      title: 'Ch',
      note: '',
      status: 'not_started',
      order: 0,
      createdAt: createdToday,
      updatedAt: createdToday
    }
    const items = [1, 2, 3].map((i) =>
      item({ id: i, title: `T${i}`, syllabusChapterId: 1, dueDate: today })
    )
    const s = suggestTop3(baseState({ items, syllabusChapters: [chapter] }))
    expect(s).toHaveLength(3)
  })

  it('tie-break: earlier due date first', () => {
    const earlier = item({ id: 2, dueDate: '2026-12-11' })
    const later = item({ id: 1, dueDate: '2026-12-12' })
    const s = suggestTop3(baseState({ items: [later, earlier] }))
    expect(s.map((x) => x.item.id)).toEqual([2, 1])
  })

  it('tie-break: older createdAt next', () => {
    const old = item({ id: 1, dueDate: today, createdAt: '2026-12-01T00:00:00.000Z' })
    const newer = item({ id: 2, dueDate: today, createdAt: '2026-12-09T00:00:00.000Z' })
    const s = suggestTop3(baseState({ items: [newer, old] }))
    expect(s.map((x) => x.item.id)).toEqual([1, 2])
  })

  it('returns empty when nothing qualifies', () => {
    const s = suggestTop3(baseState({ items: [item({ kind: 'habit', dueDate: today })] }))
    expect(s).toHaveLength(0)
  })
})
