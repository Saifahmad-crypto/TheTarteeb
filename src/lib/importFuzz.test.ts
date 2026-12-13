import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../db/db'
import { hasImportSnapshot, importBackup, previewBackup } from './backup'
import type { Item } from '../types'

function fileOf(payload: unknown, name = 'backup.json'): File {
  return new File([JSON.stringify(payload)], name, { type: 'application/json' })
}

function validPayload() {
  return {
    app: 'tarteeb',
    schemaVersion: 17,
    exportedAt: '2026-01-02T00:00:00.000Z',
    data: {
      items: [
        {
          id: 42,
          kind: 'task',
          title: 'Imported task',
          note: '',
          projectId: null,
          dueDate: null,
          scheduledFor: null,
          done: false,
          completedAt: null,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z'
        }
      ],
      habitLogs: []
    }
  }
}

async function seedExisting() {
  const item: Item = {
    id: 1,
    kind: 'task',
    title: 'Existing task',
    note: 'must survive every bad import',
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
    syllabusChapterId: null,
    scheduledStart: null,
    durationMin: null,
    habitScheduleType: null,
    habitTargetPerWeek: null,
    habitWeekdays: null,
    pausedUntil: null,
    archived: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  }
  await db.items.add(item)
  await db.meta.put({ key: 'keep-me', value: '1' })
}

beforeEach(async () => {
  await db.open()
  await Promise.all([
    db.items.clear(),
    db.habitLogs.clear(),
    db.meta.clear(),
    db.sessions.clear(),
    db.namazLogs.clear(),
    db.accounts.clear(),
    db.recurrences.clear(),
    db.semesters.clear(),
    db.subjects.clear(),
    db.slots.clear(),
    db.attendance.clear(),
    db.assessments.clear(),
    db.semesterResults.clear(),
    db.syllabusUnits.clear(),
    db.syllabusChapters.clear(),
    db.exams.clear(),
    db.subtasks.clear(),
    db.tomorrowPlans.clear(),
    db.dailyNotes.clear(),
    db.eveningReviews.clear(),
    db.moneyEntries.clear(),
    db.moneyCategories.clear(),
    db.moneyTemplates.clear(),
    db.ramadanSeasons.clear(),
    db.ramadanDays.clear(),
    db.ramadanNights.clear()
  ])
  await seedExisting()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('import fuzz and atomicity', () => {
  it('rejects malformed shapes without touching existing data', async () => {
    const bad: unknown[] = [
      null,
      [],
      'not a backup',
      {},
      { app: 'tarteeb' },
      { app: 'tarteeb', schemaVersion: 99, data: { items: [], habitLogs: [] } },
      { app: 'other', schemaVersion: 1, data: { items: [], habitLogs: [] } },
      { app: 'tarteeb', schemaVersion: 1, data: { items: 'nope', habitLogs: [] } },
      { app: 'tarteeb', schemaVersion: 1, data: { items: [], habitLogs: [] } },
      { app: 'tarteeb', schemaVersion: 1, data: { items: [{ title: 42 }], habitLogs: [] } }
    ]

    for (const payload of bad) {
      await expect(importBackup(fileOf(payload))).rejects.toBeTruthy()
      expect(await db.items.count()).toBe(1)
      expect((await db.items.get(1))?.title).toBe('Existing task')
      expect(await db.meta.get('keep-me')).toEqual({ key: 'keep-me', value: '1' })
      expect(await hasImportSnapshot()).toBe(false)
    }
  })

  it('rejects duplicate ids atomically (no half-written import)', async () => {
    const payload = validPayload()
    payload.data.items.push({ ...payload.data.items[0] })

    await expect(importBackup(fileOf(payload))).rejects.toBeTruthy()
    expect(await db.items.count()).toBe(1)
    expect(await db.items.get(1)).toBeTruthy()
    expect(await hasImportSnapshot()).toBe(false)
  })

  it('rolls the snapshot back when the write fails', async () => {
    vi.spyOn(db.items, 'bulkAdd').mockRejectedValueOnce(new Error('QuotaExceededError'))

    await expect(importBackup(fileOf(validPayload()))).rejects.toThrow('QuotaExceededError')
    expect(await db.items.count()).toBe(1)
    expect((await db.items.get(1))?.title).toBe('Existing task')
    expect(await hasImportSnapshot()).toBe(false)
  })

  it('still imports a valid file and leaves an undo snapshot', async () => {
    const counts = await importBackup(fileOf(validPayload()))
    expect(counts.items).toBe(1)
    expect((await db.items.get(42))?.title).toBe('Imported task')
    expect(await hasImportSnapshot()).toBe(true)
  })

  it('preview works without opening the database for writes', async () => {
    const preview = await previewBackup(fileOf(validPayload()))
    expect(preview.items).toBe(1)
    expect(preview.fileName).toBe('backup.json')
  })
})
