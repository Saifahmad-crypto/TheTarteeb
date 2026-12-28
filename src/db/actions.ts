import { db } from './db'
import type {
  Attendance,
  Assessment,
  DailyNote,
  Exam,
  EveningReview,
  Item,
  ItemKind,
  LearningStatus,
  MoneyCategory,
  MoneyEntry,
  MoneyTemplate,
  NewItem,
  Recurrence,
  Semester,
  SemesterResult,
  Slot,
  Subject,
  Subtask,
  SyllabusChapter,
  SyllabusUnit,
  TomorrowPlan
} from '../types'
import { dayDiff, todayKey } from '../lib/dates'
import { nextOccurrence } from '../lib/recurrence'
import { MAX_SUBTASKS, copySubtasksForNextOccurrence } from '../features/subtasks/subtasks'

const nowISO = () => new Date().toISOString()

export async function getMeta(key: string): Promise<string | null> {
  const row = await db.meta.get(key)
  return row?.value ?? null
}

export async function setMeta(key: string, value: string): Promise<void> {
  await db.meta.put({ key, value })
}

export async function ensureFirstUse(): Promise<void> {
  const existing = await db.meta.get('firstUseAt')
  if (!existing) await db.meta.put({ key: 'firstUseAt', value: nowISO() })
}

export function emptyItem(kind: ItemKind, title: string): NewItem {
  const now = nowISO()
  return {
    kind,
    title: title.trim(),
    note: '',
    projectId: null,
    dueDate: null,
    scheduledFor: null,
    done: false,
    completedAt: null,
    nextStep: null,
    watched: false,
    learningStatus: kind === 'learning' ? 'queued' : null,
    paused: false,
    reminderAt: null,
    reminderTime: null,
    createdAt: now,
    updatedAt: now,
    syllabusChapterId: null,
    scheduledStart: null,
    durationMin: null,
    habitScheduleType: null,
    habitTargetPerWeek: null,
    habitWeekdays: null,
    pausedUntil: null,
    archived: false
  }
}

export async function addItem(
  kind: ItemKind,
  title: string,
  extra: Partial<Omit<Item, 'id' | 'kind' | 'title'>> = {}
): Promise<number> {
  return db.items.add({ ...emptyItem(kind, title), ...extra } as Item)
}

export async function updateItem(id: number, patch: Partial<Item>): Promise<void> {
  await db.items.update(id, { ...patch, updatedAt: nowISO() })
}

export async function deleteItem(id: number): Promise<void> {
  await db.transaction('rw', db.items, db.habitLogs, db.subtasks, async () => {
    await db.habitLogs.where('habitId').equals(id).delete()
    await db.subtasks.where('itemId').equals(id).delete()
    await db.items.delete(id)
  })
}

/**
 * Deletes an item like deleteItem, but returns a restore function so the UI
 * can offer a short undo (also brings back habit logs and subtasks).
 */
export async function deleteItemWithUndo(id: number): Promise<(() => Promise<void>) | null> {
  const item = await db.items.get(id)
  if (!item) return null
  const logs = await db.habitLogs.where('habitId').equals(id).toArray()
  const subtasks = await db.subtasks.where('itemId').equals(id).toArray()
  await deleteItem(id)
  return async () => {
    await db.transaction('rw', db.items, db.habitLogs, db.subtasks, async () => {
      await db.items.put(item)
      if (logs.length > 0) await db.habitLogs.bulkPut(logs)
      if (subtasks.length > 0) await db.subtasks.bulkPut(subtasks)
    })
  }
}

export async function deleteProject(id: number): Promise<void> {
  await db.transaction('rw', db.items, db.subtasks, async () => {
    await db.items.where('projectId').equals(id).modify({ projectId: null, updatedAt: nowISO() })
    await db.subtasks.where('itemId').equals(id).delete()
    await db.items.delete(id)
  })
}

/** Completing always lands in the Done log; lecture/learning keep their own status in sync. */
export async function completeItem(item: Item): Promise<void> {
  if (item.kind === 'habit' || item.done) return
  await updateItem(item.id, {
    done: true,
    completedAt: nowISO(),
    ...(item.kind === 'lecture' ? { watched: true } : {}),
    ...(item.kind === 'learning' ? { learningStatus: 'done' as LearningStatus } : {})
  })
  // Recurring task? Schedule the next occurrence from the due date, not today.
  if (item.repeatId != null && item.dueDate) {
    const recurrence = await db.recurrences.get(item.repeatId)
    if (recurrence?.active) {
      const next = nextOccurrence(item.dueDate, recurrence)
      if (next) {
        const nextId = await addItem(item.kind, item.title, {
          note: item.note,
          projectId: item.projectId,
          dueDate: next,
          reminderTime: recurrence.reminderTime,
          repeatId: item.repeatId,
          repeatMissedCount: 0
        })
        const source = await db.subtasks.where('itemId').equals(item.id).toArray()
        if (source.length > 0) {
          const copies = copySubtasksForNextOccurrence(source, nextId)
          if (copies.length > 0) await db.subtasks.bulkAdd(copies as Subtask[])
        }
      }
    }
  }
}

export async function reopenItem(item: Item): Promise<void> {
  await updateItem(item.id, {
    done: false,
    completedAt: null,
    ...(item.kind === 'lecture' ? { watched: false } : {}),
    ...(item.kind === 'learning' ? { learningStatus: 'queued' as LearningStatus } : {})
  })
}

export async function setItemKind(id: number, kind: ItemKind, extra: Partial<Item> = {}): Promise<void> {
  const current = await db.items.get(id)
  const patch: Partial<Item> = {
    kind,
    learningStatus: kind === 'learning' ? 'queued' : null,
    watched: false,
    done: false,
    completedAt: null,
    nextStep: null,
    ...extra
  }
  if (kind === 'habit' || kind === 'project') {
    patch.scheduledFor = null
    patch.projectId = null
  }
  await db.transaction('rw', db.items, db.habitLogs, async () => {
    if (current?.kind === 'habit' && kind !== 'habit') {
      await db.habitLogs.where('habitId').equals(id).delete()
    }
    await db.items.update(id, { ...patch, updatedAt: nowISO() })
  })
}

export async function assignToProject(id: number, projectId: number | null): Promise<void> {
  await updateItem(id, { projectId })
}

const ACTIONABLE: ItemKind[] = ['task', 'deadline', 'lecture', 'learning']

export function isActionable(item: Item): boolean {
  return ACTIONABLE.includes(item.kind)
}

export async function countToday(today: string = todayKey()): Promise<number> {
  return db.items.where('scheduledFor').equals(today).filter((i) => !i.done).count()
}

/** Returns false when Today's 3 are already full. */
export async function scheduleToday(id: number, today: string = todayKey()): Promise<boolean> {
  return db.transaction('rw', db.items, async () => {
    const taken = await db.items
      .where('scheduledFor')
      .equals(today)
      .filter((i) => !i.done)
      .count()
    const item = await db.items.get(id)
    if (!item || item.done) return false
    if (item.scheduledFor === today) return true
    // Unlimited daily tasks allowed
    await db.items.update(id, { scheduledFor: today, updatedAt: nowISO() })
    return true
  })
}

export async function unscheduleToday(id: number): Promise<void> {
  await updateItem(id, { scheduledFor: null })
}

export async function toggleHabit(habitId: number, date: string): Promise<void> {
  await db.transaction('rw', db.habitLogs, async () => {
    const existing = await db.habitLogs.where('[habitId+date]').equals([habitId, date]).first()
    if (existing?.id != null) {
      await db.habitLogs.delete(existing.id)
    } else {
      await db.habitLogs.add({ habitId, date, note: '', status: 'done' })
    }
  })
  const { pushUndo, snapshotItem } = await import('../lib/undoService')
  const snapshot = await snapshotItem(habitId)
  if (snapshot) {
    snapshot.label = snapshot.items[0]?.title ?? 'Habit'
    snapshot.habitLogs = [{ habitId, date, exists: true }]
    pushUndo(snapshot)
  }
}

/** Only one learning item can be active. */
export async function setLearningActive(id: number | null): Promise<void> {
  await db.transaction('rw', db.items, async () => {
    const active = await db.items.where('kind').equals('learning').filter((i) => i.learningStatus === 'active').toArray()
    for (const item of active) {
      if (item.id !== id) await db.items.update(item.id, { learningStatus: 'queued', updatedAt: nowISO() })
    }
    if (id != null) {
      await db.items.update(id, { learningStatus: 'active', updatedAt: nowISO() })
    }
  })
}

export async function setNextStep(projectId: number, nextStep: string): Promise<void> {
  await updateItem(projectId, { nextStep: nextStep.trim() || null })
}

export async function markBackupDone(): Promise<void> {
  await setMeta('lastBackupAt', nowISO())
}

export async function deleteAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.items,
      db.habitLogs,
      db.meta,
      db.sessions,
      db.namazLogs,
      db.accounts,
      db.recurrences,
      db.semesters,
      db.subjects,
      db.slots,
      db.attendance,
      db.assessments,
      db.semesterResults,
      db.syllabusUnits,
      db.syllabusChapters,
      db.exams,
      db.subtasks,
      db.tomorrowPlans,
      db.dailyNotes,
      db.eveningReviews
    ],
    async () => {
      await db.items.clear()
      await db.habitLogs.clear()
      await db.meta.clear()
      await db.sessions.clear()
      await db.namazLogs.clear()
      await db.accounts.clear()
      await db.recurrences.clear()
      await db.semesters.clear()
      await db.subjects.clear()
      await db.slots.clear()
      await db.attendance.clear()
      await db.assessments.clear()
      await db.semesterResults.clear()
      await db.syllabusUnits.clear()
      await db.syllabusChapters.clear()
      await db.exams.clear()
      await db.subtasks.clear()
      await db.tomorrowPlans.clear()
      await db.dailyNotes.clear()
      await db.eveningReviews.clear()
    }
  )
}

/* ===================== Academics ===================== */

export async function addSemester(label: string): Promise<number> {
  // Only one current semester at a time.
  await db.transaction('rw', db.semesters, async () => {
    await db.semesters.toCollection().modify({ isCurrent: false })
  })
  return db.semesters.add({
    label,
    isCurrent: true,
    createdAt: nowISO(),
    archivedAt: null
  })
}

export async function getSemesters(): Promise<Semester[]> {
  return db.semesters.orderBy('createdAt').reverse().toArray()
}

export async function getCurrentSemester(): Promise<Semester | null> {
  const rows = await db.semesters.toArray()
  return rows.find((s) => s.isCurrent === true) ?? null
}

export async function setCurrentSemester(id: number): Promise<void> {
  await db.transaction('rw', db.semesters, async () => {
    await db.semesters.toCollection().modify({ isCurrent: false })
    await db.semesters.update(id, { isCurrent: true })
  })
}

export async function archiveSemester(id: number): Promise<void> {
  await db.semesters.update(id, { archivedAt: nowISO(), isCurrent: false })
}

export async function updateSemester(id: number, patch: Partial<Semester>): Promise<void> {
  await db.semesters.update(id, { ...patch })
}

export async function addSubject(subject: Omit<Subject, 'id'>): Promise<number> {
  return db.subjects.add(subject)
}

export async function getSubjects(semesterId?: number): Promise<Subject[]> {
  if (semesterId != null) {
    return db.subjects.where('semesterId').equals(semesterId).toArray()
  }
  return db.subjects.toArray()
}

export async function getSubject(id: number): Promise<Subject | undefined> {
  return db.subjects.get(id)
}

export async function updateSubject(id: number, patch: Partial<Subject>): Promise<void> {
  await db.subjects.update(id, { ...patch, updatedAt: nowISO() })
}

export async function archiveSubject(id: number): Promise<void> {
  await db.subjects.update(id, { archived: true })
}

export async function addSlot(slot: Omit<Slot, 'id'>): Promise<number> {
  return db.slots.add(slot)
}

export async function getSlots(semesterId: number): Promise<Slot[]> {
  return db.slots.where('semesterId').equals(semesterId).toArray()
}

export async function updateSlot(id: number, patch: Partial<Slot>): Promise<void> {
  await db.slots.update(id, { ...patch })
}

export async function deleteSlot(id: number): Promise<void> {
  await db.slots.delete(id)
}

export async function getSlotsForWeekday(semesterId: number, weekday: number): Promise<Slot[]> {
  return db.slots.where('[semesterId+weekday]').equals([semesterId, weekday]).toArray()
}

export async function addAttendance(record: Omit<Attendance, 'id'>): Promise<number> {
  return db.attendance.add(record)
}

export async function getAttendance(semesterId: number, subjectId: number): Promise<Attendance[]> {
  return db.attendance
    .where('subjectId')
    .equals(subjectId)
    .toArray()
    .then((rows) => rows.filter((r) => r.semesterId === semesterId))
}

export async function getAttendanceForDate(subjectId: number, date: string): Promise<Attendance | undefined> {
  return db.attendance.where('[subjectId+date]').equals([subjectId, date]).first()
}

export async function updateAttendance(id: number, patch: Partial<Attendance>): Promise<void> {
  await db.attendance.update(id, { ...patch, updatedAt: nowISO() })
}

export async function deleteAttendance(id: number): Promise<void> {
  await db.attendance.delete(id)
}

export async function addAssessment(assessment: Omit<Assessment, 'id'>): Promise<number> {
  return db.assessments.add(assessment)
}

export async function getAssessments(subjectId: number): Promise<Assessment[]> {
  return db.assessments.where('subjectId').equals(subjectId).toArray()
}

export async function updateAssessment(id: number, patch: Partial<Assessment>): Promise<void> {
  await db.assessments.update(id, { ...patch, updatedAt: nowISO() })
}

export async function deleteAssessment(id: number): Promise<void> {
  await db.assessments.delete(id)
}

export async function addSemesterResult(result: Omit<SemesterResult, 'id'>): Promise<number> {
  return db.semesterResults.add(result)
}

export async function getSemesterResults(semesterId: number | null): Promise<SemesterResult[]> {
  if (semesterId != null) {
    return db.semesterResults.where('semesterId').equals(semesterId).toArray()
  }
  return db.semesterResults.toArray()
}

export async function updateSemesterResult(id: number, patch: Partial<SemesterResult>): Promise<void> {
  await db.semesterResults.update(id, { ...patch, updatedAt: nowISO() })
}

export async function deleteSemesterResult(id: number): Promise<void> {
  await db.semesterResults.delete(id)
}

/* ===================== Recurring tasks ===================== */

export async function addRecurrence(recurrence: Omit<Recurrence, 'id'>): Promise<number> {
  return db.recurrences.add(recurrence)
}

export async function getRecurrences(): Promise<Recurrence[]> {
  return db.recurrences.toArray()
}

export async function getRecurrence(id: number): Promise<Recurrence | undefined> {
  return db.recurrences.get(id)
}

export async function updateRecurrence(id: number, patch: Partial<Recurrence>): Promise<void> {
  await db.recurrences.update(id, { ...patch, updatedAt: nowISO() })
}

export async function deleteRecurrence(id: number): Promise<void> {
  await db.recurrences.delete(id)
}

/**
 * Complete a recurring task occurrence. `completeItem` already schedules the
 * next occurrence; this alias stays for call sites that read better with it.
 */
export async function completeRecurringItem(item: Item): Promise<void> {
  await completeItem(item)
}

/**
 * Roll a stale open occurrence forward to the latest date <= today and count
 * missed occurrences. Called on startup / date change.
 */
export async function rollForwardMissed(today: string = todayKey()): Promise<void> {
  const recurrences = (await db.recurrences.toArray()).filter((r) => r.active === true)
  for (const recurrence of recurrences) {
    const occurrences = await db.items
      .where('repeatId')
      .equals(recurrence.id ?? 0)
      .filter((i) => !i.done && !!i.dueDate)
      .toArray()
    // Keep only the latest overdue occurrence; collapse older ones.
    occurrences.sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''))
    const latest = occurrences[occurrences.length - 1]
    if (!latest) continue
    const next = nextOccurrence(latest.dueDate!, recurrence)
    if (!next || dayDiff(next, today) > 0) {
      // No future occurrence; latest is overdue.
      const missed = occurrences.length - 1
      if (missed > 0) {
        await db.items.update(latest.id, { repeatMissedCount: missed })
        // Delete earlier open occurrences (they pile up otherwise).
        for (const occ of occurrences.slice(0, -1)) {
          await db.items.delete(occ.id)
        }
      } else if (latest.repeatMissedCount === 0) {
        await db.items.update(latest.id, { repeatMissedCount: 0 })
      }
    }
  }
}

/* ===================== Syllabus ===================== */

export async function getSyllabusUnits(subjectId: number): Promise<SyllabusUnit[]> {
  const rows = await db.syllabusUnits.where('subjectId').equals(subjectId).toArray()
  return rows.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))
}

export async function getSyllabusChapters(subjectId: number): Promise<SyllabusChapter[]> {
  const rows = await db.syllabusChapters.where('subjectId').equals(subjectId).toArray()
  return rows.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))
}

export async function addSyllabusUnit(
  subjectId: number,
  semesterId: number,
  title: string
): Promise<number> {
  const existing = await db.syllabusUnits.where('subjectId').equals(subjectId).toArray()
  const order = existing.reduce((max, unit) => Math.max(max, unit.order), -1) + 1
  const now = nowISO()
  return db.syllabusUnits.add({
    subjectId,
    semesterId,
    title: title.trim().slice(0, 200),
    order,
    createdAt: now,
    updatedAt: now
  })
}

export async function updateSyllabusUnit(id: number, patch: Partial<SyllabusUnit>): Promise<void> {
  await db.syllabusUnits.update(id, { ...patch, updatedAt: nowISO() })
}

export async function addSyllabusChapter(
  unitId: number,
  subjectId: number,
  semesterId: number,
  title: string,
  note = ''
): Promise<number> {
  const existing = await db.syllabusChapters.where('unitId').equals(unitId).toArray()
  const order = existing.reduce((max, chapter) => Math.max(max, chapter.order), -1) + 1
  const now = nowISO()
  return db.syllabusChapters.add({
    unitId,
    subjectId,
    semesterId,
    title: title.trim().slice(0, 200),
    note: note.trim().slice(0, 1000),
    status: 'not_started',
    order,
    createdAt: now,
    updatedAt: now
  })
}

export async function updateSyllabusChapter(id: number, patch: Partial<SyllabusChapter>): Promise<void> {
  await db.syllabusChapters.update(id, { ...patch, updatedAt: nowISO() })
}

async function clearChapterLinks(chapterIds: Set<number>): Promise<void> {
  if (chapterIds.size === 0) return
  const linked = await db.items
    .filter((item) => item.syllabusChapterId != null && chapterIds.has(item.syllabusChapterId))
    .toArray()
  for (const item of linked) {
    await db.items.update(item.id, { syllabusChapterId: null, updatedAt: nowISO() })
  }
}

export async function deleteSyllabusChapter(id: number): Promise<void> {
  await db.transaction('rw', db.syllabusChapters, db.items, async () => {
    await clearChapterLinks(new Set([id]))
    await db.syllabusChapters.delete(id)
  })
}

export async function deleteSyllabusUnit(id: number): Promise<void> {
  await db.transaction('rw', db.syllabusUnits, db.syllabusChapters, db.items, async () => {
    const chapters = await db.syllabusChapters.where('unitId').equals(id).toArray()
    await clearChapterLinks(new Set(chapters.map((chapter) => chapter.id ?? 0)))
    await db.syllabusChapters.where('unitId').equals(id).delete()
    await db.syllabusUnits.delete(id)
  })
}

/** Swaps order with the previous/next sibling. Returns false at the edge. */
export async function moveSyllabusUnit(subjectId: number, id: number, direction: -1 | 1): Promise<boolean> {
  const rows = await getSyllabusUnits(subjectId)
  const index = rows.findIndex((unit) => unit.id === id)
  const target = index + direction
  if (index < 0 || target < 0 || target >= rows.length) return false
  await db.transaction('rw', db.syllabusUnits, async () => {
    await db.syllabusUnits.update(rows[index].id!, { order: rows[target].order, updatedAt: nowISO() })
    await db.syllabusUnits.update(rows[target].id!, { order: rows[index].order, updatedAt: nowISO() })
  })
  return true
}

export async function moveSyllabusChapter(unitId: number, id: number, direction: -1 | 1): Promise<boolean> {
  const rows = (await db.syllabusChapters.where('unitId').equals(unitId).toArray()).sort(
    (a, b) => a.order - b.order || a.title.localeCompare(b.title)
  )
  const index = rows.findIndex((chapter) => chapter.id === id)
  const target = index + direction
  if (index < 0 || target < 0 || target >= rows.length) return false
  await db.transaction('rw', db.syllabusChapters, async () => {
    await db.syllabusChapters.update(rows[index].id!, { order: rows[target].order, updatedAt: nowISO() })
    await db.syllabusChapters.update(rows[target].id!, { order: rows[index].order, updatedAt: nowISO() })
  })
  return true
}

/** Syncs the chapter after its linked task is completed. */
export async function markChapterStudied(chapterId: number): Promise<void> {
  const chapter = await db.syllabusChapters.get(chapterId)
  if (!chapter || chapter.status !== 'not_started') return
  await db.syllabusChapters.update(chapterId, { status: 'studied', updatedAt: nowISO() })
}

/* ===================== Exams ===================== */

export async function getExams(semesterId?: number): Promise<Exam[]> {
  const rows =
    semesterId != null
      ? await db.exams.where('semesterId').equals(semesterId).toArray()
      : await db.exams.toArray()
  return rows.sort((a, b) => (a.date + (a.startTime ?? '')).localeCompare(b.date + (b.startTime ?? '')))
}

export async function addExam(exam: Omit<Exam, 'id' | 'createdAt' | 'updatedAt'>): Promise<number> {
  const now = nowISO()
  return db.exams.add({ ...exam, createdAt: now, updatedAt: now })
}

export async function updateExam(id: number, patch: Partial<Exam>): Promise<void> {
  await db.exams.update(id, { ...patch, updatedAt: nowISO() })
}

export async function deleteExam(id: number): Promise<void> {
  await db.exams.delete(id)
}

/* ===================== Subtasks ===================== */

export async function getSubtasks(itemId: number): Promise<Subtask[]> {
  const rows = await db.subtasks.where('itemId').equals(itemId).toArray()
  return rows.sort((a, b) => a.order - b.order)
}

export async function addSubtask(itemId: number, title: string): Promise<number | null> {
  const clean = title.trim().slice(0, 200)
  if (!clean) return null
  const existing = await db.subtasks.where('itemId').equals(itemId).toArray()
  if (existing.length >= MAX_SUBTASKS) return null
  const order = existing.reduce((max, subtask) => Math.max(max, subtask.order), -1) + 1
  const now = nowISO()
  return db.subtasks.add({
    itemId,
    title: clean,
    done: false,
    order,
    createdAt: now,
    updatedAt: now
  })
}

export async function updateSubtask(id: number, patch: Partial<Subtask>): Promise<void> {
  await db.subtasks.update(id, { ...patch, updatedAt: nowISO() })
}

export async function deleteSubtask(id: number): Promise<void> {
  const row = await db.subtasks.get(id)
  await db.subtasks.delete(id)
  if (row) {
    const { pushUndo } = await import('../lib/undoService')
    pushUndo({
      label: row.title,
      items: [],
      subtasks: [row],
      createdIds: []
    })
  }
}

export async function markAllSubtasksDone(itemId: number): Promise<void> {
  const rows = await db.subtasks.where('itemId').equals(itemId).toArray()
  for (const subtask of rows) {
    if (!subtask.done) await db.subtasks.update(subtask.id!, { done: true, updatedAt: nowISO() })
  }
}

/* ===================== Tomorrow plans ===================== */

export async function getTomorrowPlan(date: string): Promise<TomorrowPlan | undefined> {
  return db.tomorrowPlans.where('date').equals(date).first()
}

export async function saveTomorrowPlan(
  date: string,
  itemIds: number[]
): Promise<number> {
  const existing = await getTomorrowPlan(date)
  const now = nowISO()
  const cleanIds = itemIds.filter((id) => Number.isFinite(id))
  if (existing) {
    await db.tomorrowPlans.update(existing.id!, { itemIds: cleanIds, updatedAt: now })
    return existing.id!
  }
  return db.tomorrowPlans.add({
    date,
    itemIds: cleanIds,
    createdAt: now,
    updatedAt: now
  })
}

export async function deleteTomorrowPlan(date: string): Promise<void> {
  await db.tomorrowPlans.where('date').equals(date).delete()
}

/* ===================== Daily notes ===================== */

export async function getDailyNote(date: string): Promise<DailyNote | undefined> {
  return db.dailyNotes.where('date').equals(date).first()
}

export async function saveDailyNote(date: string, note: string): Promise<number> {
  const existing = await getDailyNote(date)
  const now = nowISO()
  if (existing) {
    await db.dailyNotes.update(existing.id!, { note: note.trim().slice(0, 1000), updatedAt: now })
    return existing.id!
  }
  return db.dailyNotes.add({
    date,
    note: note.trim().slice(0, 1000),
    updatedAt: now
  })
}

/* ===================== Evening reviews ===================== */

export async function getEveningReview(date: string): Promise<EveningReview | undefined> {
  return db.eveningReviews.where('date').equals(date).first()
}

export async function setEveningReviewDone(date: string, done: boolean): Promise<number> {
  const existing = await getEveningReview(date)
  const now = nowISO()
  if (existing) {
    await db.eveningReviews.update(existing.id!, { done, updatedAt: now })
    return existing.id!
  }
  return db.eveningReviews.add({
    date,
    done,
    updatedAt: now
  })
}

export async function getEveningReviewsThisWeek(today: string = todayKey()): Promise<number> {
  const start = new Date(todayKey())
  start.setDate(start.getDate() - 6)
  const startKey = start.toISOString().slice(0, 10)
  const rows = await db.eveningReviews.toArray()
  return rows.filter(
    (r) => r.done && r.date >= startKey && r.date <= today
  ).length
}

/* ===================== Dismissed suggestions (meta) ===================== */

const DISMISSED_PREFIX = 'dismissedSuggestions:'

export async function getDismissedSuggestions(date: string): Promise<number[]> {
  const raw = await getMeta(`${DISMISSED_PREFIX}${date}`)
  if (!raw) return []
  try {
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr.filter((id) => typeof id === 'number') : []
  } catch {
    return []
  }
}

export async function dismissSuggestion(date: string, itemId: number): Promise<void> {
  const current = await getDismissedSuggestions(date)
  if (current.includes(itemId)) return
  await setMeta(`${DISMISSED_PREFIX}${date}`, JSON.stringify([...current, itemId]))
}

/* ===================== Day rollover ===================== */

/** Call once on app open. Moves unfinished Today's-3 items back to Later and,
 * when Today's 3 is empty, loads a saved tomorrow plan into today's slots.
 * Returns actions that can be undone. */
export async function rolloverToday(today: string = todayKey()): Promise<{
  unscheduledIds: number[]
  scheduledIds: number[]
  planLoaded: boolean
}> {
  const lastOpenedRaw = await getMeta('lastOpenedDate')
  const lastOpened = lastOpenedRaw ?? null
  if (lastOpened === today) {
    return { unscheduledIds: [], scheduledIds: [], planLoaded: false }
  }

  const unscheduledIds: number[] = []
  const scheduledIds: number[] = []
  let planLoaded = false

  await db.transaction('rw', db.items, db.tomorrowPlans, async () => {
    // 1. Leftover unfinished Today's-3 items from yesterday -> back to Later.
    const todaysItems = await db.items
      .where('scheduledFor')
      .equals(today)
      .filter((i) => !i.done && i.kind !== 'habit' && i.kind !== 'project')
      .toArray()
    for (const item of todaysItems) {
      await db.items.update(item.id, { scheduledFor: null, updatedAt: nowISO() })
      unscheduledIds.push(item.id)
    }

    // 2. If Today's 3 is empty and a tomorrow plan exists for today, load it.
    const itemsAfter = await db.items
      .where('scheduledFor')
      .equals(today)
      .filter((i) => !i.done && i.kind !== 'habit' && i.kind !== 'project')
      .toArray()
    const openSlots = Math.max(0, 3 - itemsAfter.length)
    if (openSlots > 0) {
      const plan = await getTomorrowPlan(today)
      const ids = (plan?.itemIds ?? []).slice(0, openSlots)
      for (const id of ids) {
        const ok = await scheduleToday(id, today)
        if (ok) scheduledIds.push(id)
      }
      if (ids.length > 0) planLoaded = true
    }
  })

  await setMeta('lastOpenedDate', today)
  return { unscheduledIds, scheduledIds, planLoaded }
}

/** Delete everything including the new 10b tables. */
export async function deleteAllData10b(): Promise<void> {
  // kept for reference; the real deleteAllData is updated inline below.
  return
}

/** Reverses a rollover: unload the plan and put leftovers back in Today's 3. */
export async function undoRollover(
  result: { unscheduledIds: number[]; scheduledIds: number[] },
  today: string = todayKey()
): Promise<void> {
  await db.transaction('rw', db.items, async () => {
    for (const id of result.scheduledIds) {
      await db.items.update(id, { scheduledFor: null, updatedAt: nowISO() })
    }
    for (const id of result.unscheduledIds) {
      await db.items.update(id, { scheduledFor: today, updatedAt: nowISO() })
    }
  })
}

/* ===================== Evening review settings ===================== */

/** Evening review time, HH:MM (default 21:00). */
export async function getEveningReviewTime(): Promise<string> {
  const raw = await getMeta('eveningReviewTime')
  return raw ?? '21:00'
}

export async function setEveningReviewTime(time: string): Promise<void> {
  await setMeta('eveningReviewTime', time)
}

/** Auto-suggest when Today's 3 is empty (default off). */
export async function getEveningReviewAutoSuggest(): Promise<boolean> {
  const raw = await getMeta('eveningReviewAutoSuggest')
  return raw === 'true'
}

export async function setEveningReviewAutoSuggest(value: boolean): Promise<void> {
  await setMeta('eveningReviewAutoSuggest', value ? 'true' : 'false')
}

/** Add a daily recurring .ics reminder for evening review (default off). */
export async function getEveningReviewAddIcs(): Promise<boolean> {
  const raw = await getMeta('eveningReviewAddIcs')
  return raw === 'true'
}

export async function setEveningReviewAddIcs(value: boolean): Promise<void> {
  await setMeta('eveningReviewAddIcs', value ? 'true' : 'false')
}


/* ===================== Timeline scheduling ===================== */

export async function scheduleItemBlock(
  id: number,
  date: string,
  startMin: number,
  durationMin: number
): Promise<void> {
  const hh = String(Math.floor(startMin / 60)).padStart(2, '0')
  const mm = String(startMin % 60).padStart(2, '0')
  await db.items.update(id, {
    scheduledStart: `${date}T${hh}:${mm}`,
    durationMin: Math.max(15, Math.round(durationMin)),
    updatedAt: nowISO()
  })
}

export async function unscheduleItemBlock(id: number): Promise<void> {
  await db.items.update(id, { scheduledStart: null, durationMin: null, updatedAt: nowISO() })
}

export async function getItemsForDate(date: string): Promise<Item[]> {
  const rows = await db.items.toArray()
  return rows.filter(
    (item) =>
      (item.scheduledStart?.slice(0, 10) === date) ||
      item.dueDate === date ||
      item.scheduledFor === date
  )
}

/* ===================== Habit upgrade ===================== */

export async function setHabitSchedule(
  itemId: number,
  schedule: Partial<Pick<Item, 'habitScheduleType' | 'habitTargetPerWeek' | 'habitWeekdays'>>
): Promise<void> {
  await db.items.update(itemId, { ...schedule, updatedAt: nowISO() })
}

export async function setHabitPausedUntil(itemId: number, pausedUntil: string | null): Promise<void> {
  await db.items.update(itemId, { pausedUntil, updatedAt: nowISO() })
}

export async function archiveHabit(itemId: number): Promise<void> {
  await db.items.update(itemId, { archived: true, updatedAt: nowISO() })
}

export async function unarchiveHabit(itemId: number): Promise<void> {
  await db.items.update(itemId, { archived: false, updatedAt: nowISO() })
}

/** Upserts one day's log (done/skipped/note). Used for ticks and backfill. */
export async function setHabitLogDay(
  habitId: number,
  date: string,
  status: 'done' | 'skipped' | null,
  note = ''
): Promise<void> {
  const existing = await db.habitLogs.where('[habitId+date]').equals([habitId, date]).first()
  if (status == null) {
    if (existing?.id != null) await db.habitLogs.delete(existing.id)
    return
  }
  if (existing?.id != null) {
    await db.habitLogs.update(existing.id, { status, note: note.trim().slice(0, 200) })
  } else {
    await db.habitLogs.add({ habitId, date, status, note: note.trim().slice(0, 200) })
  }
}

/** Marks a day as skipped (rest/travel), or clears it when already skipped. */
export async function toggleHabitSkipped(habitId: number, date: string): Promise<void> {
  const existing = await db.habitLogs.where('[habitId+date]').equals([habitId, date]).first()
  if (existing?.status === 'skipped') {
    await db.habitLogs.delete(existing.id!)
  } else if (existing?.id != null) {
    await db.habitLogs.update(existing.id, { status: 'skipped' })
  } else {
    await db.habitLogs.add({ habitId, date, status: 'skipped', note: '' })
  }
}

/* ===================== Money ===================== */

export const DEFAULT_MONEY_CATEGORIES = [
  'Food',
  'Travel',
  'Books and stationery',
  'Recharge and internet',
  'Subscriptions and tools',
  'Fees',
  'Fun',
  'Other'
] as const

export async function ensureMoneyCategories(): Promise<MoneyCategory[]> {
  let categories = await db.moneyCategories.toArray()
  if (categories.length === 0) {
    const rows = DEFAULT_MONEY_CATEGORIES.map((name, index) => ({
      name,
      archived: false,
      order: index
    }))
    await db.moneyCategories.bulkAdd(rows)
    categories = await db.moneyCategories.toArray()
  }
  return categories.sort((a, b) => a.order - b.order)
}

export async function addMoneyCategory(name: string): Promise<number> {
  const existing = await db.moneyCategories.toArray()
  const order = existing.reduce((max, c) => Math.max(max, c.order), -1) + 1
  return db.moneyCategories.add({ name: name.trim().slice(0, 60), archived: false, order })
}

export async function renameMoneyCategory(id: number, name: string): Promise<void> {
  await db.moneyCategories.update(id, { name: name.trim().slice(0, 60) })
}

export async function archiveMoneyCategory(id: number): Promise<void> {
  await db.moneyCategories.update(id, { archived: true })
}

export async function addMoneyEntry(
  entry: Omit<MoneyEntry, 'id' | 'createdAt' | 'updatedAt'>
): Promise<number> {
  const now = nowISO()
  return db.moneyEntries.add({ ...entry, createdAt: now, updatedAt: now })
}

export async function updateMoneyEntry(id: number, patch: Partial<MoneyEntry>): Promise<void> {
  await db.moneyEntries.update(id, { ...patch, updatedAt: nowISO() })
}

export async function deleteMoneyEntry(id: number): Promise<MoneyEntry | undefined> {
  const row = await db.moneyEntries.get(id)
  await db.moneyEntries.delete(id)
  return row
}

export async function addMoneyTemplate(
  template: Omit<MoneyTemplate, 'id' | 'createdAt' | 'updatedAt'>
): Promise<number> {
  const now = nowISO()
  return db.moneyTemplates.add({ ...template, createdAt: now, updatedAt: now })
}

export async function updateMoneyTemplate(id: number, patch: Partial<MoneyTemplate>): Promise<void> {
  await db.moneyTemplates.update(id, { ...patch, updatedAt: nowISO() })
}

export async function deleteMoneyTemplate(id: number): Promise<void> {
  await db.moneyTemplates.delete(id)
}

/**
 * Adds any due template occurrences that are missing. Idempotent by
 * (templateId, occurrenceDate). Returns the created entries.
 */
export async function generateDueTemplateEntries(
  today: string = todayKey()
): Promise<MoneyEntry[]> {
  const { templateOccurrences } = await import('../lib/money')
  const templates = (await db.moneyTemplates.toArray()).filter((t) => !t.paused)
  const created: MoneyEntry[] = []

  for (const template of templates) {
    if (template.id == null) continue
    const occurrences = templateOccurrences(template.cadence, template.startDate, today)
    for (const occurrenceDate of occurrences) {
      const existing = await db.moneyEntries
        .where('[templateId+occurrenceDate]')
        .equals([template.id, occurrenceDate])
        .first()
      if (existing) continue
      const now = nowISO()
      const entry: MoneyEntry = {
        amountPaise: template.amountPaise,
        type: template.type,
        categoryId: template.categoryId,
        date: occurrenceDate,
        note: template.note,
        templateId: template.id,
        occurrenceDate,
        createdAt: now,
        updatedAt: now
      }
      const id = await db.moneyEntries.add(entry)
      created.push({ ...entry, id })
    }
  }
  return created
}
