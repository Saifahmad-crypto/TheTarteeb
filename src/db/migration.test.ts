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
    { habitId: 2, date: '2026-12-09', note: '', status: 'done' as const },
    { habitId: 2, date: '2026-12-10', note: '', status: 'done' as const }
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
    expect(db.verno).toBe(15)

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
    expect(await db.tomorrowPlans.count()).toBe(0)
    expect(await db.dailyNotes.count()).toBe(0)
    expect(await db.eveningReviews.count()).toBe(0)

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

    // Phase 10b tables are writable and indexed by date.
    const planId = await db.tomorrowPlans.add({
      date: '2026-12-11',
      itemIds: [1, 2],
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z'
    })
    expect(planId).toBeGreaterThan(0)
    expect(await db.tomorrowPlans.where('date').equals('2026-12-11').count()).toBe(1)
    await db.dailyNotes.add({
      date: '2026-12-10',
      note: 'One line',
      updatedAt: '2026-12-10T00:00:00.000Z'
    })
    await db.eveningReviews.add({
      date: '2026-12-10',
      done: true,
      updatedAt: '2026-12-10T00:00:00.000Z'
    })
    expect(await db.dailyNotes.where('date').equals('2026-12-10').count()).toBe(1)
    expect(await db.eveningReviews.where('date').equals('2026-12-10').count()).toBe(1)
  })
})

describe('Dexie migration v6 -> v7 (Phase 10a -> Phase 10b)', () => {
  afterEach(async () => {
    const { db } = await import('./db')
    await db.delete().catch(() => undefined)
    await db.close()
    Dexie.delete('tarteeb').catch(() => undefined)
  })

  async function seedPhase10a(): Promise<void> {
    const old = new Dexie('tarteeb')

    old.version(6).stores({
      items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt, repeatId',
      habitLogs: '++id, habitId, date, [habitId+date]',
      meta: 'key',
      sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
      namazLogs: 'id, date, prayer, status',
      accounts: '++id, tool, status, resetAt, updatedAt',
      recurrences: '++id, active, type',
      semesters: '++id, isCurrent, createdAt',
      subjects: '++id, semesterId, archived, [semesterId+archived]',
      slots: '++id, semesterId, subjectId, weekday, [semesterId+weekday]',
      attendance: '++id, semesterId, subjectId, date, [subjectId+date], [slotId+date]',
      assessments: '++id, semesterId, subjectId',
      semesterResults: '++id, semesterId, isManual',
      syllabusUnits: '++id, subjectId, semesterId, [subjectId+order]',
      syllabusChapters: '++id, unitId, subjectId, semesterId, status, [unitId+order], [subjectId+order]',
      exams: '++id, subjectId, semesterId, date, [semesterId+date]',
      subtasks: '++id, itemId, done, [itemId+order]'
    })

    await old.open()

    const semesterId = await old.table('semesters').add({
      label: 'Semester 1',
      isCurrent: true,
      createdAt: '2026-12-01T00:00:00.000Z',
      archivedAt: null
    })
    const subjectId = await old.table('subjects').add({
      semesterId,
      name: 'Physics',
      code: 'PH101',
      type: 'theory',
      credits: 4,
      teacher: 'Sir Khan',
      color: '#D62839',
      archived: false,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
      attendanceTarget: null,
      manualAttended: 0,
      manualTotal: 0,
      grade: null
    })
    const unitId = await old.table('syllabusUnits').add({
      subjectId,
      semesterId,
      title: 'Unit 1',
      order: 0,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z'
    })
    const chapterId = await old.table('syllabusChapters').add({
      unitId,
      subjectId,
      semesterId,
      title: 'Chapter 1',
      note: 'Read chapter 1',
      status: 'not_started',
      order: 0,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z'
    })
    await old.table('exams').add({
      subjectId,
      semesterId,
      kind: 'mid_sem',
      customName: null,
      date: '2026-12-15',
      startTime: '10:00',
      room: 'Hall A',
      notes: 'Bring ID',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z'
    })
    const itemId = await old.table('items').add({
      id: 1,
      kind: 'task',
      title: 'Revise chapter 1',
      note: '',
      projectId: null,
      dueDate: '2026-12-14',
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
      syllabusChapterId: chapterId,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z'
    })
    await old.table('subtasks').add({
      itemId,
      title: 'Read pages 1-10',
      done: false,
      order: 0,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z'
    })
    await old.table<Meta>('meta').bulkAdd([
      { key: 'onboarded', value: '1' },
      { key: 'settings', value: '{"theme":"light"}' },
      { key: 'lastModifiedAt', value: '2026-12-10T10:00:00.000Z' }
    ])

    old.close()
  }

  it('keeps every Phase 10a row and creates new 10b tables empty', async () => {
    await seedPhase10a()

    const { db } = await import('./db')
    await db.open()
    expect(db.verno).toBe(15)

    // Old rows survive untouched.
    const items = await db.items.toArray()
    expect(items).toHaveLength(1)
    expect(items[0].title).toBe('Revise chapter 1')
    expect(items[0].syllabusChapterId).toBeDefined()

    const chapters = await db.syllabusChapters.toArray()
    expect(chapters).toHaveLength(1)
    expect(chapters[0].title).toBe('Chapter 1')

    const exams = await db.exams.toArray()
    expect(exams).toHaveLength(1)
    expect(exams[0].kind).toBe('mid_sem')

    const subtasks = await db.subtasks.toArray()
    expect(subtasks).toHaveLength(1)
    expect(subtasks[0].itemId).toBe(1)

    // Meta preserved.
    expect(await db.meta.get('lastModifiedAt')).toEqual({
      key: 'lastModifiedAt',
      value: '2026-12-10T10:00:00.000Z'
    })

    // New 10b tables are empty but usable.
    expect(await db.tomorrowPlans.count()).toBe(0)
    expect(await db.dailyNotes.count()).toBe(0)
    expect(await db.eveningReviews.count()).toBe(0)

    // New tables are writable and indexed by date.
    const planId = await db.tomorrowPlans.add({
      date: '2026-12-11',
      itemIds: [1],
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z'
    })
    expect(planId).toBeGreaterThan(0)
    expect(await db.tomorrowPlans.where('date').equals('2026-12-11').count()).toBe(1)
  })
})

describe('Dexie migration v11 -> v12 (Phase 13 -> Phase 14)', () => {
  afterEach(async () => {
    const { db } = await import('./db')
    await db.delete().catch(() => undefined)
    await db.close()
    Dexie.delete('tarteeb').catch(() => undefined)
  })

  async function seedPhase13(): Promise<void> {
    const old = new Dexie('tarteeb')
    old.version(11).stores({
      items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt, repeatId',
      habitLogs: '++id, habitId, date, [habitId+date]',
      meta: 'key',
      sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
      namazLogs: 'id, date, prayer, status',
      accounts: '++id, tool, status, resetAt, updatedAt',
      recurrences: '++id, active, type',
      semesters: '++id, isCurrent, createdAt',
      subjects: '++id, semesterId, archived, [semesterId+archived]',
      slots: '++id, semesterId, subjectId, weekday, [semesterId+weekday]',
      attendance: '++id, semesterId, subjectId, date, [subjectId+date], [slotId+date]',
      assessments: '++id, semesterId, subjectId',
      semesterResults: '++id, semesterId, isManual',
      syllabusUnits: '++id, subjectId, semesterId, [subjectId+order]',
      syllabusChapters: '++id, unitId, subjectId, semesterId, status, [unitId+order], [subjectId+order]',
      exams: '++id, subjectId, semesterId, date, [semesterId+date]',
      subtasks: '++id, itemId, done, [itemId+order]',
      tomorrowPlans: '++id, date, [date]',
      dailyNotes: '++id, date, [date]',
      eveningReviews: '++id, date, [date]'
    })
    await old.open()
    await old.table('items').add({
      id: 5,
      kind: 'habit',
      title: 'Quran',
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
      reminderTime: '05:30',
      repeatId: null,
      repeatMissedCount: 0,
      syllabusChapterId: null,
      scheduledStart: null,
      durationMin: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z'
    })
    await old.table('habitLogs').bulkAdd([
      { habitId: 5, date: '2026-12-10' },
      { habitId: 5, date: '2026-12-11' },
      { habitId: 5, date: '2026-12-12' }
    ])
    old.close()
  }

  it('keeps habits and their logs valid and creates empty money tables', async () => {
    await seedPhase13()
    const { db } = await import('./db')
    await db.open()
    expect(db.verno).toBe(15)

    const habit = await db.items.get(5)
    expect(habit?.habitScheduleType).toBeNull()
    expect(habit?.archived).toBe(false)

    const logs = await db.habitLogs.where('habitId').equals(5).toArray()
    expect(logs).toHaveLength(3)
    expect(logs.every((log) => log.status === 'done' && log.note === '')).toBe(true)

    expect(await db.moneyEntries.count()).toBe(0)
    expect(await db.moneyCategories.count()).toBe(0)
    expect(await db.moneyTemplates.count()).toBe(0)

    const categoryId = await db.moneyCategories.add({ name: 'Food', archived: false, order: 0 })
    const entryId = await db.moneyEntries.add({
      amountPaise: 50000,
      type: 'expense',
      categoryId,
      date: '2026-12-12',
      note: 'Lunch',
      templateId: null,
      occurrenceDate: null,
      createdAt: '2026-12-12T10:00:00.000Z',
      updatedAt: '2026-12-12T10:00:00.000Z'
    })
    expect(entryId).toBeGreaterThan(0)
  })
})

describe('Dexie migration v12 -> v13 (Phase 14 -> Phase 15)', () => {
  afterEach(async () => {
    const { db } = await import('./db')
    await db.delete().catch(() => undefined)
    await db.close()
    Dexie.delete('tarteeb').catch(() => undefined)
  })

  async function seedPhase14(): Promise<void> {
    const old = new Dexie('tarteeb')
    old.version(12).stores({
      items: '++id, kind, projectId, dueDate, scheduledFor, done, createdAt, repeatId',
      habitLogs: '++id, habitId, date, [habitId+date]',
      meta: 'key',
      sessions: '++id, category, linkedTaskId, projectId, startedAt, type, completed',
      namazLogs: 'id, date, prayer, status',
      accounts: '++id, tool, status, resetAt, updatedAt',
      recurrences: '++id, active, type',
      semesters: '++id, isCurrent, createdAt',
      subjects: '++id, semesterId, archived, [semesterId+archived]',
      slots: '++id, semesterId, subjectId, weekday, [semesterId+weekday]',
      attendance: '++id, semesterId, subjectId, date, [subjectId+date], [slotId+date]',
      assessments: '++id, semesterId, subjectId',
      semesterResults: '++id, semesterId, isManual',
      syllabusUnits: '++id, subjectId, semesterId, [subjectId+order]',
      syllabusChapters: '++id, unitId, subjectId, semesterId, status, [unitId+order], [subjectId+order]',
      exams: '++id, subjectId, semesterId, date, [semesterId+date]',
      subtasks: '++id, itemId, done, [itemId+order]',
      tomorrowPlans: '++id, date, [date]',
      dailyNotes: '++id, date, [date]',
      eveningReviews: '++id, date, [date]',
      moneyEntries: '++id, date, categoryId, templateId, [templateId+occurrenceDate]',
      moneyCategories: '++id, archived, order',
      moneyTemplates: '++id, paused, cadence'
    })
    await old.open()
    await old.table('items').add({
      id: 7,
      kind: 'habit',
      title: 'Quran',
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
      reminderTime: '05:30',
      repeatId: null,
      repeatMissedCount: 0,
      syllabusChapterId: null,
      scheduledStart: null,
      durationMin: null,
      habitScheduleType: 'weekly',
      habitTargetPerWeek: 3,
      habitWeekdays: null,
      pausedUntil: null,
      archived: false,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z'
    })
    await old.table('moneyCategories').add({ id: 1, name: 'Food', archived: false, order: 0 })
    await old.table('moneyEntries').add({
      id: 1,
      amountPaise: 25000,
      type: 'expense',
      categoryId: 1,
      date: '2026-12-12',
      note: 'Lunch',
      templateId: null,
      occurrenceDate: null,
      createdAt: '2026-12-12T10:00:00.000Z',
      updatedAt: '2026-12-12T10:00:00.000Z'
    })
    old.close()
  }

  it('keeps Phase 14 rows untouched and creates empty Ramadan tables', async () => {
    await seedPhase14()
    const { db } = await import('./db')
    await db.open()
    expect(db.verno).toBe(15)

    const habit = await db.items.get(7)
    expect(habit?.habitScheduleType).toBe('weekly')
    expect(habit?.habitTargetPerWeek).toBe(3)
    expect(await db.moneyEntries.count()).toBe(1)
    expect((await db.moneyEntries.toArray())[0]?.amountPaise).toBe(25000)

    expect(await db.ramadanSeasons.count()).toBe(0)
    expect(await db.ramadanDays.count()).toBe(0)
    expect(await db.ramadanNights.count()).toBe(0)

    await db.ramadanSeasons.put({
      id: '1448',
      estimatedStart: '2027-02-08',
      start: '2027-02-07',
      shift: -1,
      manualStart: null,
      monthLength: null,
      eidDate: null,
      eidMark: null,
      setupDone: true,
      summary: null,
      createdAt: '2027-01-01T00:00:00.000Z',
      updatedAt: '2027-01-01T00:00:00.000Z'
    })
    await db.ramadanDays.put({
      date: '2027-02-07',
      season: '1448',
      day: 1,
      fast: 'fasting',
      sehriDone: true,
      iftarDone: false,
      taraweeh: null,
      quranPages: 5,
      juz: null,
      sadaqah: false,
      sadaqahNote: '',
      eidFitrSadaqah: false,
      updatedAt: '2027-02-07T20:00:00.000Z'
    })
    expect(await db.ramadanDays.where('season').equals('1448').count()).toBe(1)
    expect(await db.ramadanSeasons.get('1448')).toBeDefined()
  })
})
