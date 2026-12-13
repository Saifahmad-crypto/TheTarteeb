import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'

/**
 * Every shipped Dexie version, rebuilt from the schema history in db.ts.
 * The fixtures only seed the tables that existed at that version; the point is
 * that the shipped upgrade functions must carry a real v1…v13 database to the
 * current version without losing rows or leaving orphans.
 *
 * Each iteration imports a fresh `./db` module: Dexie remembers the version it
 * last opened at, so reusing a singleton after swapping the underlying
 * database would skip the upgrade chain.
 */
const BASE_ITEMS = '++id, kind, projectId, dueDate, scheduledFor, done, createdAt'

function storesFor(version: number): Record<string, string> {
  const stores: Record<string, string> = {
    items: version >= 4 ? `${BASE_ITEMS}, repeatId` : BASE_ITEMS,
    habitLogs: '++id, habitId, date, [habitId+date]',
    meta: 'key'
  }
  if (version >= 2) stores.sessions = '++id, category, linkedTaskId, projectId, startedAt, type, completed'
  if (version >= 3) {
    stores.namazLogs = 'id, date, prayer, status'
    stores.accounts = '++id, tool, status, resetAt, updatedAt'
  }
  if (version >= 4) {
    stores.recurrences = '++id, active, type'
    stores.semesters = '++id, isCurrent, createdAt'
    stores.subjects = '++id, semesterId, archived, [semesterId+archived]'
    stores.slots = '++id, semesterId, subjectId, weekday, [semesterId+weekday]'
    stores.attendance = '++id, semesterId, subjectId, date, [subjectId+date], [slotId+date]'
    stores.assessments = '++id, semesterId, subjectId'
    stores.semesterResults = '++id, semesterId, isManual'
  }
  if (version >= 6) {
    stores.syllabusUnits = '++id, subjectId, semesterId, [subjectId+order]'
    stores.syllabusChapters =
      '++id, unitId, subjectId, semesterId, status, [unitId+order], [subjectId+order]'
    stores.exams = '++id, subjectId, semesterId, date, [semesterId+date]'
    stores.subtasks = '++id, itemId, done, [itemId+order]'
  }
  if (version >= 7) {
    stores.tomorrowPlans = '++id, date, [date]'
    stores.dailyNotes = '++id, date, [date]'
    stores.eveningReviews = '++id, date, [date]'
  }
  if (version >= 12) {
    stores.moneyEntries = '++id, date, categoryId, templateId, [templateId+occurrenceDate]'
    stores.moneyCategories = '++id, archived, order'
    stores.moneyTemplates = '++id, paused, cadence'
  }
  if (version >= 13) {
    stores.ramadanSeasons = 'id, start, estimatedStart'
    stores.ramadanDays = 'date, season, day'
    stores.ramadanNights = 'id, season, night'
  }
  if (version >= 14) {
    stores.items = `${BASE_ITEMS}, repeatId, completedAt`
  }
  if (version >= 15) {
    stores.notes = '++id, updatedAt, pinned, parentType, parentId, [parentType+parentId], createdAt'
    stores.weeklyReviews = 'weekStart, completedAt'
  }
  if (version >= 16) {
    stores.guitarCourses = '++id, archived, createdAt'
    stores.guitarGrades = '++id, courseId, order'
    stores.guitarModules = '++id, courseId, gradeId, order, [courseId+order]'
    stores.guitarItems = '++id, courseId, gradeId, moduleId, order, type, status, [moduleId+order]'
    stores.practiceLogs = '++id, date, itemId, moduleId'
  }
  return stores
}

async function seedLegacy(version: number): Promise<void> {
  await Dexie.delete('tarteeb')
  const legacy = new Dexie('tarteeb')
  for (let at = 1; at <= version; at += 1) legacy.version(at).stores(storesFor(at))
  await legacy.open()

  // A real database at version N already carries the fields its own upgrade
  // added on the way there, so the fixture includes them too. Only fields
  // added by a *later* version are left for the chain to backfill.
  const shippedFields: Record<string, unknown> = {}
  if (version >= 2) shippedFields.paused = false
  if (version >= 3) {
    shippedFields.reminderAt = null
    shippedFields.reminderTime = null
  }
  if (version >= 4) {
    shippedFields.repeatId = null
    shippedFields.repeatMissedCount = 0
  }
  if (version >= 6) shippedFields.syllabusChapterId = null
  if (version >= 11) {
    shippedFields.scheduledStart = null
    shippedFields.durationMin = null
  }
  if (version >= 12) {
    shippedFields.habitScheduleType = null
    shippedFields.habitTargetPerWeek = null
    shippedFields.habitWeekdays = null
    shippedFields.pausedUntil = null
    shippedFields.archived = false
  }

  const baseRow = {
    note: 'keep',
    projectId: null,
    dueDate: null,
    scheduledFor: null,
    done: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  }
  await legacy
    .table('items')
    .bulkAdd([
      { ...baseRow, ...shippedFields, id: 1, kind: 'task', title: 'Legacy task' },
      { ...baseRow, ...shippedFields, id: 2, kind: 'habit', title: 'Legacy habit', note: '' }
    ])
  const logRow: Record<string, unknown> = { habitId: 2, date: '2026-01-02' }
  if (version >= 12) {
    logRow.note = ''
    logRow.status = 'done'
  }
  await legacy.table('habitLogs').add(logRow)
  await legacy.table('meta').bulkAdd([
    { key: 'settings', value: '{"theme":"light"}' },
    { key: 'legacyFlag', value: 'kept' }
  ])
  if (version >= 2) {
    await legacy.table('sessions').add({
      category: 'study',
      linkedTaskId: 1,
      projectId: null,
      startedAt: '2026-01-02T06:00:00.000Z',
      endedAt: '2026-01-02T07:00:00.000Z',
      durationMinutes: 60,
      type: 'focus',
      completed: true
    })
  }
  legacy.close()
}

afterEach(async () => {
  const { db } = await import('./db')
  await db.delete().catch(() => undefined)
  await db.close()
  await Dexie.delete('tarteeb').catch(() => undefined)
})

describe('Dexie migration chain', () => {
  it('carries every shipped version (1…15, incl. 17c data) to the current schema', async () => {
    for (let version = 1; version <= 15; version += 1) {
      await seedLegacy(version)

      const { db } = await import('./db')
      await db.open()

      expect(db.verno, `upgraded from v${version}`).toBe(16)
      expect(await db.notes.count()).toBe(0)
      expect(await db.weeklyReviews.count()).toBe(0)
      expect(await db.guitarCourses.count()).toBe(0)
      expect(await db.guitarItems.count()).toBe(0)
      expect(await db.items.count()).toBe(2)
      expect(await db.habitLogs.count()).toBe(1)
      expect(await db.meta.get('legacyFlag')).toEqual({ key: 'legacyFlag', value: 'kept' })

      const task = await db.items.get(1)
      expect(task?.title).toBe('Legacy task')
      // Backfills applied by the chain.
      expect(task?.paused, `paused from v${version}`).toBe(false)
      expect(task?.repeatId).toBe(null)
      expect(task?.repeatMissedCount).toBe(0)
      expect(task?.archived).toBe(false)
      expect(task?.scheduledStart ?? null).toBe(null)
      expect(task?.durationMin ?? null).toBe(null)

      const habit = await db.items.get(2)
      expect(habit?.habitScheduleType ?? null).toBe(null)
      expect(habit?.habitTargetPerWeek ?? null).toBe(null)

      const log = await db.habitLogs.toCollection().first()
      expect(log?.habitId).toBe(2)
      expect(log?.status).toBe('done')
      expect(log?.note).toBe('')
      expect(await db.items.get(log!.habitId)).toBeTruthy()

      if (version >= 2) expect(await db.sessions.count()).toBe(1)
      expect(db.items.schema.indexes.map((index) => index.name)).toContain('completedAt')

      await db.delete()
      await db.close()
      await Dexie.delete('tarteeb')
    }
  }, 60_000)
})
