import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'
import type { Account, HabitLog, Item, Meta, NamazLog, Session } from '../types'

/** Build a Phase 5 (version 3) database exactly as it shipped in fe8b276. */
async function seedPhase5(): Promise<void> {
  const old = new Dexie('tarteeb')

  old.version(1).stores({
    items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt',
    habitLogs: '++id, habitId, date, [habitId+date]',
    meta: 'key'
  })

  old.version(2).stores({
    items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt',
    habitLogs: '++id, habitId, date, [habitId+date]',
    meta: 'key',
    sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed'
  })

  old.version(3).stores({
    items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt',
    habitLogs: '++id, habitId, date, [habitId+date]',
    meta: 'key',
    sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
    namazLogs: 'id, date, prayer, status',
    accounts: '++id, tool, status, resetAt, updatedAt'
  })

  await old.open()

  // Phase 5 items have no repeat fields at all.
  const items: Item[] = [
    {
      id: 1,
      kind: 'task',
      title: 'Assignment submit karna hai',
      note: 'Maths',
      projectId: null,
      dueDate: '2026-12-10',
      scheduledFor: null,
      done: false,
      completedAt: null,
      nextStep: null,
      watched: false,
      learningStatus: null,
      paused: false,
      reminderAt: null,
      reminderTime: '08:00',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z'
    } as Item,
    {
      id: 2,
      kind: 'habit',
      title: 'Quran rozana',
      note: '',
      projectId: null,
      dueDate: null,
      scheduledFor: null,
      done: false,
      completedAt: null,
      nextStep: null,
      watched: false,
      learningStatus: null,
      paused: true,
      reminderAt: null,
      reminderTime: '05:30',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z'
    } as Item,
    {
      id: 3,
      kind: 'deadline',
      title: 'Project viva',
      note: '',
      projectId: 2,
      dueDate: '2026-12-20',
      scheduledFor: null,
      done: true,
      completedAt: '2026-12-05T10:00:00.000Z',
      nextStep: null,
      watched: false,
      learningStatus: null,
      paused: false,
      reminderAt: '2026-12-19T09:00:00.000Z',
      reminderTime: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-05T10:00:00.000Z'
    } as Item
  ]
  await old.table<Item>('items').bulkAdd(items)

  await old.table<HabitLog>('habitLogs').bulkAdd([
    { habitId: 2, date: '2026-12-09' },
    { habitId: 2, date: '2026-12-10' }
  ])
  await old.table<Meta>('meta').bulkAdd([
    { key: 'onboarded', value: '1' },
    { key: 'settings', value: '{"theme":"light"}' }
  ])
  await old.table<Session>('sessions').add({
    category: 'study',
    linkedTaskId: 1,
    projectId: null,
    startedAt: '2026-12-10T06:00:00.000Z',
    endedAt: '2026-12-10T07:00:00.000Z',
    durationMinutes: 60,
    type: 'focus',
    completed: true
  } as Session)
  await old.table<NamazLog>('namazLogs').add({
    id: '2026-12-10:fajr',
    date: '2026-12-10',
    prayer: 'fajr',
    status: 'ontime',
    markedAt: '2026-12-10T05:10:00.000Z'
  } as NamazLog)
  await old.table<Account>('accounts').add({
    id: 1,
    tool: 'ChatGPT',
    label: 'Personal',
    identifier: 'user@example.com',
    plan: 'Free',
    status: 'available',
    resetAt: null,
    lastUsedAt: null,
    notes: '',
    hideEmail: false,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z'
  } as Account)

  old.close()
}

describe('Dexie migration v3 -> v5 (Phase 5 -> Phase 6)', () => {
  afterEach(async () => {
    // Fresh module instance so the next test starts from a clean factory.
    const { db } = await import('./db')
    await db.delete().catch(() => undefined)
    await db.close()
    Dexie.delete('tarteeb').catch(() => undefined)
  })

  it('keeps every Phase 5 row and adds the two repeat fields', async () => {
    await seedPhase5()

    const { db } = await import('./db')
    await db.open()
    expect(db.verno).toBe(6)

    // Old rows survive untouched.
    const items = await db.items.toArray()
    expect(items).toHaveLength(3)
    expect(items.map((i) => i.title)).toEqual([
      'Assignment submit karna hai',
      'Quran rozana',
      'Project viva'
    ])
    expect(items.find((i) => i.id === 2)?.paused).toBe(true)
    expect(items.find((i) => i.id === 3)?.done).toBe(true)
    expect(items.find((i) => i.id === 1)?.reminderTime).toBe('08:00')

    // The upgrade backfills the new fields on old rows.
    expect(items.every((i) => i.repeatId === null)).toBe(true)
    expect(items.every((i) => i.repeatMissedCount === 0)).toBe(true)
    expect(items.every((i) => i.syllabusChapterId === null)).toBe(true)

    expect(await db.habitLogs.count()).toBe(2)
    expect(await db.meta.get('onboarded')).toEqual({ key: 'onboarded', value: '1' })
    expect(await db.sessions.count()).toBe(1)
    expect(await db.namazLogs.get('2026-12-10:fajr')).toBeTruthy()
    expect(await db.accounts.count()).toBe(1)
  })

  it('creates the new Phase 6 tables empty and usable', async () => {
    await seedPhase5()

    const { db } = await import('./db')
    await db.open()

    expect(await db.recurrences.count()).toBe(0)
    expect(await db.semesters.count()).toBe(0)
    expect(await db.subjects.count()).toBe(0)
    expect(await db.slots.count()).toBe(0)
    expect(await db.attendance.count()).toBe(0)
    expect(await db.assessments.count()).toBe(0)
    expect(await db.semesterResults.count()).toBe(0)
    expect(await db.syllabusUnits.count()).toBe(0)
    expect(await db.syllabusChapters.count()).toBe(0)
    expect(await db.exams.count()).toBe(0)
    expect(await db.subtasks.count()).toBe(0)

    const semesterId = await db.semesters.add({
      label: 'Semester 1',
      isCurrent: true,
      createdAt: '2026-12-11T00:00:00.000Z',
      archivedAt: null
    })
    const subjectId = await db.subjects.add({
      semesterId,
      name: 'Maths',
      code: 'MA101',
      type: 'theory',
      credits: 4,
      teacher: 'Sir Khan',
      color: '#D62839',
      attendanceTarget: null,
      manualAttended: 0,
      manualTotal: 0,
      grade: null,
      archived: false,
      createdAt: '2026-12-11T00:00:00.000Z',
      updatedAt: '2026-12-11T00:00:00.000Z'
    })
    const recurrenceId = await db.recurrences.add({
      type: 'daily',
      interval: 1,
      weekdays: [],
      monthDay: null,
      endDate: null,
      title: 'Rozana revision',
      note: '',
      projectId: null,
      reminderTime: '20:00',
      active: true,
      createdAt: '2026-12-11T00:00:00.000Z',
      updatedAt: '2026-12-11T00:00:00.000Z'
    })

    expect(subjectId).toBeGreaterThan(0)
    expect(recurrenceId).toBeGreaterThan(0)

    // A brand-new recurring item links to the recurrence without data loss.
    await db.items.add({
      id: 99,
      kind: 'task',
      title: 'Rozana revision',
      note: '',
      projectId: null,
      dueDate: '2026-12-12',
      scheduledFor: null,
      done: false,
      completedAt: null,
      nextStep: null,
      watched: false,
      learningStatus: null,
      paused: false,
      reminderAt: null,
      reminderTime: '20:00',
      repeatId: recurrenceId,
      repeatMissedCount: 0,
      createdAt: '2026-12-11T00:00:00.000Z',
      updatedAt: '2026-12-11T00:00:00.000Z'
    } as Item)

    const created = await db.items.get(99)
    expect(created?.repeatId).toBe(recurrenceId)
    expect(created?.repeatMissedCount).toBe(0)

    // Compound / repeat indexes used by the Phase 6 UI actually exist.
    await db.slots.add({
      semesterId,
      subjectId,
      weekday: 1,
      startTime: '09:00',
      endTime: '10:00',
      room: null
    })
    expect(await db.slots.where('[semesterId+weekday]').equals([semesterId, 1]).count()).toBe(1)
    expect(await db.items.where('repeatId').equals(recurrenceId).count()).toBe(1)
  })
})
