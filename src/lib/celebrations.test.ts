import { describe, expect, it } from 'vitest'
import type { CelebrationsSettings, Item } from '../types'
import { DEFAULT_CELEBRATIONS_SETTINGS } from './settings'
import {
  completedSlotsToday,
  earnedStreakMilestones,
  newlyEarned,
  shouldCelebrateThree,
  streakFlag,
  subjectFullyStudied
} from './celebrations'
import { deskRootClasses } from '../features/desk/desk'

function item(partial: Partial<Item>): Item {
  return {
    id: 1,
    kind: 'task',
    title: 'x',
    note: '',
    projectId: null,
    dueDate: null,
    scheduledFor: '2027-01-05',
    done: true,
    completedAt: null,
    nextStep: null,
    watched: false,
    learningStatus: null,
    paused: false,
    reminderAt: null,
    reminderTime: null,
    createdAt: '2027-01-01T00:00:00.000Z',
    updatedAt: '2027-01-01T00:00:00.000Z',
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
    ...partial
  }
}

const SETTINGS: CelebrationsSettings = { ...DEFAULT_CELEBRATIONS_SETTINGS }

describe('completedSlotsToday', () => {
  it('counts done slots capped at 3, excluding habits and projects', () => {
    const items = [
      item({ id: 1 }),
      item({ id: 2 }),
      item({ id: 3 }),
      item({ id: 4 }),
      item({ id: 5, kind: 'habit' }),
      item({ id: 6, kind: 'project' }),
      item({ id: 7, done: false }),
      item({ id: 8, scheduledFor: '2027-01-04' })
    ]
    expect(completedSlotsToday(items, '2027-01-05')).toBe(3)
    expect(completedSlotsToday([], '2027-01-05')).toBe(0)
    expect(completedSlotsToday(items.slice(0, 1), '2027-01-05')).toBe(1)
  })
})

describe('shouldCelebrateThree', () => {
  it('fires once per day only', () => {
    expect(shouldCelebrateThree(SETTINGS, 3, '2027-01-05')).toBe(true)
    expect(shouldCelebrateThree({ ...SETTINGS, lastThreeDate: '2027-01-05' }, 3, '2027-01-05')).toBe(false)
    expect(shouldCelebrateThree({ ...SETTINGS, lastThreeDate: '2027-01-05' }, 3, '2027-01-06')).toBe(true)
    expect(shouldCelebrateThree(SETTINGS, 2, '2027-01-05')).toBe(false)
  })

  it('never fires when celebrations are off', () => {
    expect(shouldCelebrateThree({ ...SETTINGS, enabled: false }, 3, '2027-01-05')).toBe(false)
  })
})

describe('newlyEarned', () => {
  const base = {
    settings: SETTINGS,
    focusSessions: 0,
    allHabitsToday: false,
    maxHabitStreak: 0,
    hasBackup: false,
    syllabusComplete: false
  }

  it('fires each milestone once', () => {
    expect(newlyEarned({ ...base, focusSessions: 1 })).toEqual(['firstFocus'])
    expect(newlyEarned({ ...base, settings: { ...SETTINGS, firstFocus: true }, focusSessions: 5 })).toEqual([])
    expect(newlyEarned({ ...base, allHabitsToday: true })).toEqual(['firstAllHabits'])
    expect(newlyEarned({ ...base, hasBackup: true })).toEqual(['firstBackup'])
    expect(newlyEarned({ ...base, syllabusComplete: true })).toEqual(['syllabus100'])
  })

  it('maps streak thresholds to flags', () => {
    expect(streakFlag(7)).toBe('streak7')
    expect(streakFlag(30)).toBe('streak30')
    expect(streakFlag(8)).toBeNull()
    expect(newlyEarned({ ...base, maxHabitStreak: 14 })).toEqual(['streak14'])
    expect(newlyEarned({ ...base, settings: { ...SETTINGS, streak14: true }, maxHabitStreak: 14 })).toEqual([])
  })

  it('fires nothing when celebrations are disabled', () => {
    expect(
      newlyEarned({
        ...base,
        settings: { ...SETTINGS, enabled: false },
        focusSessions: 3,
        allHabitsToday: true,
        maxHabitStreak: 100,
        hasBackup: true,
        syllabusComplete: true
      })
    ).toEqual([])
  })
})

describe('earnedStreakMilestones + subjectFullyStudied', () => {
  it('lists crossed thresholds for habit chips', () => {
    expect(earnedStreakMilestones(0)).toEqual([])
    expect(earnedStreakMilestones(6)).toEqual([])
    expect(earnedStreakMilestones(7)).toEqual([7])
    expect(earnedStreakMilestones(45)).toEqual([7, 14, 30])
    expect(earnedStreakMilestones(100)).toEqual([7, 14, 30, 60, 100])
  })

  it('requires every chapter studied', () => {
    expect(subjectFullyStudied([])).toBe(false)
    expect(subjectFullyStudied(['studied', 'revised'])).toBe(true)
    expect(subjectFullyStudied(['studied', 'not_started'])).toBe(false)
  })
})

describe('deskRootClasses', () => {
  it('is cumulative for 0, 1, 2 and 3 completed slots', () => {
    expect(deskRootClasses({ completedSlots: 0, ramadanActive: false })).toEqual([])
    expect(deskRootClasses({ completedSlots: 1, ramadanActive: false })).toEqual(['today-1'])
    expect(deskRootClasses({ completedSlots: 2, ramadanActive: false })).toEqual(['today-2'])
    expect(deskRootClasses({ completedSlots: 3, ramadanActive: false })).toEqual(['today-3'])
    expect(deskRootClasses({ completedSlots: 9, ramadanActive: false })).toEqual(['today-3'])
  })

  it('adds ramadan only while active, and a new day (0 slots) resets today classes', () => {
    expect(deskRootClasses({ completedSlots: 2, ramadanActive: true })).toEqual(['today-2', 'ramadan'])
    expect(deskRootClasses({ completedSlots: 0, ramadanActive: true })).toEqual(['ramadan'])
    expect(deskRootClasses({ completedSlots: 0, ramadanActive: false })).toEqual([])
  })
})
