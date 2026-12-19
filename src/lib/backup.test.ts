import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../db/db'
import {
  buildBackupFile,
  importBackup,
  isBackupOlder,
  previewBackup,
  shareBackup,
  undoImport
} from './backup'
import type { Item } from '../types'

const NOW = '2026-05-01T10:00:00.000Z'

async function seedItem(title = 'Round trip task'): Promise<void> {
  const item: Item = {
    id: 1,
    kind: 'task',
    title,
    note: 'Keep this note',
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
    createdAt: NOW,
    updatedAt: NOW
  }
  await db.items.add(item)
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
    db.moneyTemplates.clear()
  ])
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('backup export and import', () => {
  it('round trips items, notes and lastModifiedAt', async () => {
    await seedItem()
    await db.meta.put({ key: 'lastModifiedAt', value: NOW })

    const { file, filename } = await buildBackupFile()
    expect(filename).toMatch(/^tarteeb-backup-\d{4}-\d{2}-\d{2}\.json$/)

    const payload = JSON.parse(await file.text()) as {
      schemaVersion: number
      lastModifiedAt: string | null
      data: { items: Item[] }
    }
    expect(payload.schemaVersion).toBe(23)
    expect(payload.lastModifiedAt).toBe(NOW)
    expect(payload.data.items[0].note).toBe('Keep this note')

    await db.items.clear()
    await db.meta.clear()
    const result = await importBackup(file)

    expect(result.items).toBe(1)
    const restored = await db.items.toArray()
    expect(restored[0].title).toBe('Round trip task')
    expect(restored[0].note).toBe('Keep this note')
    expect((await db.meta.get('lastModifiedAt'))?.value).toBe(NOW)
  })

  it('round trips syllabus units, chapters, exams and subtasks', async () => {
    const semesterId = await db.semesters.add({
      label: 'Semester 1',
      isCurrent: true,
      createdAt: NOW,
      archivedAt: null
    })
    const subjectId = await db.subjects.add({
      semesterId,
      name: 'Chemistry',
      code: 'CH101',
      type: 'theory',
      credits: 4,
      teacher: null,
      color: '#D62839',
      archived: false,
      createdAt: NOW,
      updatedAt: NOW,
      attendanceTarget: null,
      manualAttended: 0,
      manualTotal: 0,
      grade: null
    })
    const unitId = await db.syllabusUnits.add({
      subjectId,
      semesterId,
      title: 'Unit 1',
      order: 0,
      createdAt: NOW,
      updatedAt: NOW
    })
    const chapterId = await db.syllabusChapters.add({
      unitId,
      subjectId,
      semesterId,
      title: 'Atomic structure',
      note: 'Read chapter 1',
      status: 'studied',
      order: 0,
      createdAt: NOW,
      updatedAt: NOW
    })
    await db.exams.add({
      subjectId,
      semesterId,
      kind: 'mid_sem',
      customName: null,
      date: '2026-06-15',
      startTime: '10:00',
      room: 'Hall A',
      notes: 'Bring ID',
      createdAt: NOW,
      updatedAt: NOW
    })
    const itemId = await db.items.add({
      id: 9,
      kind: 'task',
      title: 'Revise atomic structure',
      note: '',
      projectId: null,
      dueDate: '2026-06-10',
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
      syllabusChapterId: chapterId,
      createdAt: NOW,
      updatedAt: NOW
    })
    await db.subtasks.add({
      itemId,
      title: 'Read pages 1-10',
      done: false,
      order: 0,
      createdAt: NOW,
      updatedAt: NOW
    })
    await db.meta.put({ key: 'lastModifiedAt', value: NOW })

    const { file } = await buildBackupFile()
    const payload = JSON.parse(await file.text()) as {
      schemaVersion: number
      data: {
        syllabusUnits: unknown[]
        syllabusChapters: unknown[]
        exams: unknown[]
        subtasks: unknown[]
        items: Item[]
      }
    }
    expect(payload.schemaVersion).toBe(23)
    expect(payload.data.syllabusUnits).toHaveLength(1)
    expect(payload.data.syllabusChapters).toHaveLength(1)
    expect(payload.data.exams).toHaveLength(1)
    expect(payload.data.subtasks).toHaveLength(1)
    expect(payload.data.items[0].syllabusChapterId).toBe(chapterId)

    await db.syllabusUnits.clear()
    await db.syllabusChapters.clear()
    await db.exams.clear()
    await db.subtasks.clear()
    await db.items.clear()
    await db.meta.clear()

    await importBackup(file)

    const units = await db.syllabusUnits.toArray()
    expect(units).toHaveLength(1)
    expect(units[0].title).toBe('Unit 1')

    const chapters = await db.syllabusChapters.toArray()
    expect(chapters).toHaveLength(1)
    expect(chapters[0].status).toBe('studied')

    const exams = await db.exams.toArray()
    expect(exams).toHaveLength(1)
    expect(exams[0].kind).toBe('mid_sem')
    expect(exams[0].room).toBe('Hall A')

    const restored = await db.items.toArray()
    expect(restored[0].syllabusChapterId).toBe(chapters[0].id)

    const subtasks = await db.subtasks.toArray()
    expect(subtasks).toHaveLength(1)
    expect(subtasks[0].itemId).toBe(restored[0].id)
    expect((await db.meta.get('lastModifiedAt'))?.value).toBe(NOW)
  })

  it('round trips tomorrow plans, daily notes and evening reviews', async () => {
    await db.subjects.add({
      semesterId: 1,
      name: 'Physics',
      code: 'PH101',
      type: 'theory',
      credits: 4,
      teacher: null,
      color: '#D62839',
      archived: false,
      createdAt: NOW,
      updatedAt: NOW,
      attendanceTarget: null,
      manualAttended: 0,
      manualTotal: 0,
      grade: null
    })
    const itemId = await db.items.add({
      id: 11,
      kind: 'task',
      title: 'Read chapter 2',
      note: '',
      projectId: null,
      dueDate: '2026-06-15',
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
      createdAt: NOW,
      updatedAt: NOW
    })

    await db.semesters.add({
      id: 1,
      label: 'Semester 1',
      isCurrent: true,
      createdAt: NOW,
      archivedAt: null
    })
    await db.tomorrowPlans.add({
      date: '2026-06-16',
      itemIds: [itemId],
      createdAt: NOW,
      updatedAt: NOW
    })
    await db.dailyNotes.add({
      date: '2026-06-15',
      note: 'Productive day.',
      updatedAt: NOW
    })
    await db.eveningReviews.add({
      date: '2026-06-15',
      done: true,
      updatedAt: NOW
    })
    await db.meta.put({ key: 'lastModifiedAt', value: NOW })

    const { file } = await buildBackupFile()
    const payload = JSON.parse(await file.text()) as {
      schemaVersion: number
      data: {
        tomorrowPlans: unknown[]
        dailyNotes: unknown[]
        eveningReviews: unknown[]
      }
    }
    expect(payload.schemaVersion).toBe(23)
    expect(payload.data.tomorrowPlans).toHaveLength(1)
    expect(payload.data.dailyNotes).toHaveLength(1)
    expect(payload.data.eveningReviews).toHaveLength(1)

    await db.tomorrowPlans.clear()
    await db.dailyNotes.clear()
    await db.eveningReviews.clear()
    await db.items.clear()
    await db.subjects.clear()
    await db.semesters.clear()
    await db.meta.clear()

    await importBackup(file)

    const plans = await db.tomorrowPlans.toArray()
    expect(plans).toHaveLength(1)
    expect(plans[0].itemIds).toEqual([itemId])

    const notes = await db.dailyNotes.toArray()
    expect(notes).toHaveLength(1)
    expect(notes[0].note).toBe('Productive day.')

    const reviews = await db.eveningReviews.toArray()
    expect(reviews).toHaveLength(1)
    expect(reviews[0].done).toBe(true)
    expect((await db.meta.get('lastModifiedAt'))?.value).toBe(NOW)
  })

  it('round trips money categories, entries and templates', async () => {
    await seedItem()
    const categoryId = await db.moneyCategories.add({ name: 'Food', archived: false, order: 0 })
    const templateId = await db.moneyTemplates.add({
      amountPaise: 150000,
      type: 'expense',
      categoryId,
      note: 'Mess fees',
      cadence: 'monthly',
      startDate: '2026-12-01',
      paused: false,
      createdAt: NOW,
      updatedAt: NOW
    })
    await db.moneyEntries.add({
      amountPaise: 125050,
      type: 'expense',
      categoryId,
      date: '2026-12-02',
      note: 'Lunch',
      templateId,
      occurrenceDate: '2026-12-01',
      createdAt: NOW,
      updatedAt: NOW
    })
    const habitId = await db.items.add({
      id: 21,
      kind: 'habit',
      title: 'Guitar',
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
      syllabusChapterId: null,
      scheduledStart: null,
      durationMin: null,
      habitScheduleType: 'weekly',
      habitTargetPerWeek: 3,
      habitWeekdays: null,
      pausedUntil: null,
      archived: false,
      createdAt: NOW,
      updatedAt: NOW
    })
    await db.habitLogs.add({ habitId, date: '2026-12-10', note: 'Felt good', status: 'skipped' })

    const { file } = await buildBackupFile()
    const payload = JSON.parse(await file.text()) as {
      schemaVersion: number
      data: {
        moneyEntries: unknown[]
        moneyCategories: unknown[]
        moneyTemplates: unknown[]
      }
    }
    expect(payload.schemaVersion).toBe(23)
    expect(payload.data.moneyEntries).toHaveLength(1)
    expect(payload.data.moneyCategories).toHaveLength(1)
    expect(payload.data.moneyTemplates).toHaveLength(1)

    await db.moneyEntries.clear()
    await db.moneyCategories.clear()
    await db.moneyTemplates.clear()
    await db.habitLogs.clear()
    await db.items.clear()

    await importBackup(file)

    const entries = await db.moneyEntries.toArray()
    expect(entries).toHaveLength(1)
    expect(entries[0].amountPaise).toBe(125050)
    expect(entries[0].templateId).toBe(templateId)

    const restoredHabit = await db.items.get(habitId)
    expect(restoredHabit?.habitScheduleType).toBe('weekly')
    expect(restoredHabit?.habitTargetPerWeek).toBe(3)

    const restoredLog = (await db.habitLogs.where('habitId').equals(habitId).toArray())[0]
    expect(restoredLog?.status).toBe('skipped')
    expect(restoredLog?.note).toBe('Felt good')
  })

  it('round trips Ramadan seasons, days and nights', async () => {
    await seedItem()
    await db.ramadanSeasons.put({
      id: '1448',
      estimatedStart: '2027-02-08',
      start: '2027-02-07',
      shift: -1,
      manualStart: null,
      monthLength: 29,
      eidDate: '2027-03-08',
      eidMark: 'today',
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
      iftarDone: true,
      taraweeh: '8',
      quranPages: 12,
      juz: 1,
      sadaqah: true,
      sadaqahNote: 'Helped a neighbour',
      eidFitrSadaqah: false,
      updatedAt: '2027-02-07T21:00:00.000Z'
    })
    await db.ramadanNights.put({
      id: '1448-21',
      season: '1448',
      night: 21,
      qiyam: true,
      quran: false,
      dua: true,
      dhikr: false,
      updatedAt: '2027-02-27T22:00:00.000Z'
    })

    const { file } = await buildBackupFile()
    const payload = JSON.parse(await file.text()) as {
      schemaVersion: number
      data: { ramadanSeasons: unknown[]; ramadanDays: unknown[]; ramadanNights: unknown[] }
    }
    expect(payload.schemaVersion).toBe(23)
    expect(payload.data.ramadanSeasons).toHaveLength(1)
    expect(payload.data.ramadanDays).toHaveLength(1)
    expect(payload.data.ramadanNights).toHaveLength(1)

    await db.ramadanSeasons.clear()
    await db.ramadanDays.clear()
    await db.ramadanNights.clear()
    await db.items.clear()

    await importBackup(file)

    const season = await db.ramadanSeasons.get('1448')
    expect(season?.shift).toBe(-1)
    expect(season?.monthLength).toBe(29)
    const day = await db.ramadanDays.get('2027-02-07')
    expect(day?.fast).toBe('fasting')
    expect(day?.quranPages).toBe(12)
    const night = await db.ramadanNights.get('1448-21')
    expect(night?.qiyam).toBe(true)
    expect(night?.dua).toBe(true)
  })

  it('imports older backups without lastModifiedAt', async () => {
    await seedItem()
    const { file } = await buildBackupFile()
    const current = JSON.parse(await file.text()) as {
      exportedAt: string
      data: Record<string, unknown>
    }
    const legacy = new File(
      [
        JSON.stringify({
          app: 'tarteeb',
          version: 7,
          exportedAt: current.exportedAt,
          ...current.data
        })
      ],
      'old-backup.json',
      { type: 'application/json' }
    )

    const preview = await previewBackup(legacy)
    expect(preview.legacy).toBe(true)
    expect(preview.lastModifiedAt).toBeNull()

    await importBackup(legacy)
    expect((await db.meta.get('lastModifiedAt'))?.value).toBe(current.exportedAt)
  })

  it('undoes an import once', async () => {
    await seedItem('Before import')
    const { file } = await buildBackupFile()

    await db.items.clear()
    await seedItem('After import source')
    await importBackup(file)
    expect((await db.items.toArray())[0].title).toBe('Before import')

    await undoImport()
    expect((await db.items.toArray())[0].title).toBe('After import source')
  })

  it('compares backup time with the device last change', () => {
    expect(isBackupOlder('2026-05-01T10:00:00.000Z', '2026-05-02T10:00:00.000Z')).toBe(true)
    expect(isBackupOlder('2026-05-02T10:00:00.000Z', '2026-05-01T10:00:00.000Z')).toBe(false)
    expect(isBackupOlder('2026-05-02T10:00:00.000Z', null)).toBe(false)
  })
})

describe('share fallback', () => {
  function stubDownloadEnvironment() {
    const click = vi.fn()
    const link = { href: '', download: '', style: {}, click, remove: vi.fn() }
    vi.stubGlobal('document', {
      createElement: () => link,
      body: { appendChild: vi.fn() }
    })
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:backup', revokeObjectURL: vi.fn() })
    vi.stubGlobal('window', { setTimeout: (fn: () => void) => fn() })
    return click
  }

  it('downloads when file sharing is unsupported', async () => {
    await seedItem()
    const click = stubDownloadEnvironment()
    vi.stubGlobal('navigator', { canShare: () => false })

    const result = await shareBackup()
    expect(result.outcome).toBe('downloaded')
    expect(click).toHaveBeenCalledTimes(1)
  })

  it('treats a cancelled share as a download, not an error', async () => {
    await seedItem()
    const click = stubDownloadEnvironment()
    const share = vi.fn().mockRejectedValue(Object.assign(new Error('cancelled'), { name: 'AbortError' }))
    vi.stubGlobal('navigator', { canShare: () => true, share })

    const result = await shareBackup()
    expect(share).toHaveBeenCalledTimes(1)
    expect(result.outcome).toBe('downloaded')
    expect(click).toHaveBeenCalledTimes(1)
  })
})
