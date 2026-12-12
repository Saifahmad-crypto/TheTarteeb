import { describe, expect, it } from 'vitest'
import type { Item } from '../../types'
import i18n from '../../i18n'
import { icsEventForReminder, nextHabitOccurrence, reminderBuckets, reminderEntries } from './reminders'

function item(overrides: Partial<Item> = {}): Item {
  return {
    id: 1,
    kind: 'task',
    title: 'Maths revision',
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

const now = new Date(2026, 11, 10, 10, 0, 0)

describe('reminder entries', () => {
  it('finds one-off reminders and skips completed items', () => {
    const due = new Date(2026, 11, 10, 9, 0, 0).toISOString()
    const entries = reminderEntries(
      [item({ reminderAt: due }), item({ id: 2, reminderAt: due, done: true })],
      now
    )
    expect(entries).toHaveLength(1)
    expect(entries[0].daily).toBe(false)
  })

  it('creates a daily habit entry at the configured time', () => {
    const entries = reminderEntries([item({ kind: 'habit', reminderTime: '08:30' })], now)
    expect(entries).toHaveLength(1)
    expect(entries[0].daily).toBe(true)
    expect(entries[0].dueAt.getHours()).toBe(8)
    expect(entries[0].dueAt.getMinutes()).toBe(30)
  })

  it('buckets overdue and today separately', () => {
    const buckets = reminderBuckets(
      [
        item({ id: 1, reminderAt: new Date(2026, 11, 10, 9).toISOString() }),
        item({ id: 2, reminderAt: new Date(2026, 11, 10, 18).toISOString() }),
        item({ id: 3, reminderAt: new Date(2026, 11, 12, 9).toISOString() })
      ],
      now
    )
    expect(buckets.overdue.map((entry) => entry.item.id)).toEqual([1])
    expect(buckets.today.map((entry) => entry.item.id)).toEqual([2])
  })

  it('rolls a passed habit time to tomorrow', () => {
    const next = nextHabitOccurrence('08:30', now)
    expect(next?.getDate()).toBe(11)
    expect(next?.getHours()).toBe(8)
  })
})

describe('reminder ICS events', () => {
  it('exports a one-off reminder with an alarm', () => {
    const event = icsEventForReminder(
      item({ reminderAt: new Date(2026, 11, 10, 18).toISOString() }),
      10,
      now
    )
    expect(event?.summary).toBe('Maths revision')
    expect(event?.alarmMinutes).toBe(10)
    expect(event?.rrule).toBeUndefined()
  })

  it('exports a daily habit reminder with RRULE', () => {
    const event = icsEventForReminder(item({ kind: 'habit', reminderTime: '08:30' }), 5, now)
    expect(event?.rrule).toBe('FREQ=DAILY')
    expect(event?.alarmMinutes).toBe(5)
    expect(event?.start.getHours()).toBe(8)
  })

  it('returns null when there is no reminder', () => {
    expect(icsEventForReminder(item(), 10, now)).toBeNull()
  })

  it('writes the event description in the language active at creation', async () => {
    await i18n.changeLanguage('hinglish')
    const hinglish = icsEventForReminder(item({ kind: 'habit', reminderTime: '08:30' }), 5, now)
    expect(hinglish?.description).toBe('Roz ka habit reminder — Tarteeb')

    await i18n.changeLanguage('en')
    const english = icsEventForReminder(item({ kind: 'habit', reminderTime: '08:30' }), 5, now)
    expect(english?.description).toBe('Daily habit reminder — Tarteeb')

    const fallback = icsEventForReminder(
      item({ reminderAt: new Date(2026, 11, 10, 18).toISOString(), note: '' }),
      10,
      now
    )
    expect(fallback?.description).toBe('Tarteeb reminder')
    await i18n.changeLanguage('en')
  })
})
