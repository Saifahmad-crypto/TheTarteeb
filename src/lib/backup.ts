import { db } from '../db/db'
import { isDemoMode } from './demo'
import type {
  Account,
  AccountStatus,
  Attendance,
  Assessment,
  DailyNote,
  Exam,
  EveningReview,
  GuitarCourse,
  GuitarGrade,
  GuitarItem,
  GuitarModule,
  HabitLog,
  Item,
  ItemKind,
  LearningStatus,
  Meta,
  MoneyCategory,
  MoneyEntry,
  MoneyTemplate,
  NamazKey,
  NamazLog,
  NamazStatus,
  Note,
  PracticeLog,
  RamadanDay,
  RamadanNight,
  RamadanSeason,
  Recurrence,
  Semester,
  SemesterResult,
  Session,
  Settings,
  Slot,
  Subject,
  Subtask,
  SyllabusChapter,
  SyllabusUnit,
  TomorrowPlan,
  WeeklyFocus,
  WeeklyReview,
  WeeklyReviewSnapshot
} from '../types'
import { todayKey } from '../lib/dates'
import { setMeta } from '../db/actions'
import { pauseLastModifiedTracking, resumeLastModifiedTracking } from '../db/lastModified'
import { DEFAULT_SETTINGS, normalizeSettings, parseSettings } from '../lib/settings'
import { emitFirstBackupCelebration } from '../lib/celebrations'
import { DEFAULT_SUBJECT_COLOR } from '../lib/subjectColors'
import { parseWeeklyFocus } from '../lib/weeklyFocus'
import { MAX_SUBTASKS } from '../features/subtasks/subtasks'
import {
  decryptBackupText,
  encryptBackupText,
  isEncryptedBackup
} from './cryptoBackup'

const SCHEMA_VERSION = 24
const KINDS: ItemKind[] = ['task', 'deadline', 'habit', 'lecture', 'project', 'learning']
const STATUSES: LearningStatus[] = ['queued', 'active', 'done']
const SESSION_TYPES: Session['type'][] = ['focus', 'break']
const NAMAZ_KEYS: NamazKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'tahajjud', 'duha', 'witr', 'quran']
const NAMAZ_STATUSES: NamazStatus[] = ['ontime', 'jamaat', 'qaza', 'done']
const ACCOUNT_STATUSES: AccountStatus[] = ['available', 'limit', 'resetting']
const SYLLABUS_STATUSES: SyllabusChapter['status'][] = ['not_started', 'studied', 'revised']
const EXAM_KINDS: Exam['kind'][] = ['mid_sem', 'end_sem', 'lab_viva', 'other']
const SNAPSHOT_KEY = 'importUndo'
const SNAPSHOT_AT_KEY = 'importUndoAt'

export interface BackupData {
  items: Item[]
  habitLogs: HabitLog[]
  meta: Meta[]
  sessions: Session[]
  settings: Settings
  weeklyFocus: WeeklyFocus | null
  namazLogs: NamazLog[]
  accounts: Account[]
  recurrences: Recurrence[]
  semesters: Semester[]
  subjects: Subject[]
  slots: Slot[]
  attendance: Attendance[]
  assessments: Assessment[]
  semesterResults: SemesterResult[]
  syllabusUnits: SyllabusUnit[]
  syllabusChapters: SyllabusChapter[]
  exams: Exam[]
  subtasks: Subtask[]
  tomorrowPlans: TomorrowPlan[]
  dailyNotes: DailyNote[]
  eveningReviews: EveningReview[]
  moneyEntries: MoneyEntry[]
  moneyCategories: MoneyCategory[]
  moneyTemplates: MoneyTemplate[]
  ramadanSeasons: RamadanSeason[]
  ramadanDays: RamadanDay[]
  ramadanNights: RamadanNight[]
  notes: Note[]
  weeklyReviews: WeeklyReview[]
  guitarCourses: GuitarCourse[]
  guitarGrades: GuitarGrade[]
  guitarModules: GuitarModule[]
  guitarItems: GuitarItem[]
  practiceLogs: PracticeLog[]
}

export interface BackupFile {
  app: 'tarteeb'
  schemaVersion: number
  exportedAt: string
  /** Last user-data change. Missing in old backups. */
  lastModifiedAt: string | null
  data: BackupData
}

export interface BackupCounts {
  items: number
  tasks: number
  habitLogs: number
  sessions: number
  namazLogs: number
  accounts: number
  recurrences: number
  semesters: number
  subjects: number
  slots: number
  attendance: number
  assessments: number
  semesterResults: number
  syllabusUnits: number
  syllabusChapters: number
  exams: number
  subtasks: number
  tomorrowPlans: number
  dailyNotes: number
  eveningReviews: number
  moneyEntries: number
  moneyCategories: number
  moneyTemplates: number
  ramadanSeasons: number
  ramadanDays: number
  ramadanNights: number
  notes: number
  weeklyReviews: number
  guitarCourses: number
  guitarGrades: number
  guitarModules: number
  guitarItems: number
  practiceLogs: number
}

export interface BackupPreview extends BackupCounts {
  file: File
  fileName: string
  exportedAt: string
  lastModifiedAt: string | null
  schemaVersion: number
  legacy: boolean
}

interface ParsedBackup {
  data: BackupData
  counts: BackupCounts
  exportedAt: string
  lastModifiedAt: string | null
  schemaVersion: number
  legacy: boolean
}

function lastModifiedFromMeta(rows: Meta[]): string | null {
  return nullableIso(rows.find((entry) => entry.key === 'lastModifiedAt')?.value ?? null)
}

/** True when the backup was exported before this device's last data change. */
export function isBackupOlder(exportedAt: string, deviceLastModifiedAt: string | null): boolean {
  if (!deviceLastModifiedAt) return false
  const backupTime = new Date(exportedAt).getTime()
  const deviceTime = new Date(deviceLastModifiedAt).getTime()
  if (!Number.isFinite(backupTime) || !Number.isFinite(deviceTime)) return false
  return backupTime < deviceTime
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

export function backupShareFilename(date = new Date()): string {
  return `tarteeb-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}.json`
}

function filterSnapshotMeta(rows: Meta[]): Meta[] {
  return rows.filter((entry) => entry.key !== SNAPSHOT_KEY && entry.key !== SNAPSHOT_AT_KEY)
}

async function collectData(): Promise<BackupData> {
  const [items, habitLogs, meta, sessions, namazLogs, accounts, recurrences, semesters, subjects, slots, attendance, assessments, semesterResults, syllabusUnits, syllabusChapters, exams, subtasks, tomorrowPlans, dailyNotes, eveningReviews, moneyEntries, moneyCategories, moneyTemplates, ramadanSeasons, ramadanDays, ramadanNights, notes, weeklyReviews, guitarCourses, guitarGrades, guitarModules, guitarItems, practiceLogs] = await Promise.all([
    db.items.toArray(),
    db.habitLogs.toArray(),
    db.meta.toArray(),
    db.sessions.toArray(),
    db.namazLogs.toArray(),
    db.accounts.toArray(),
    db.recurrences.toArray(),
    db.semesters.toArray(),
    db.subjects.toArray(),
    db.slots.toArray(),
    db.attendance.toArray(),
    db.assessments.toArray(),
    db.semesterResults.toArray(),
    db.syllabusUnits.toArray(),
    db.syllabusChapters.toArray(),
    db.exams.toArray(),
    db.subtasks.toArray(),
    db.tomorrowPlans.toArray(),
    db.dailyNotes.toArray(),
    db.eveningReviews.toArray(),
    db.moneyEntries.toArray(),
    db.moneyCategories.toArray(),
    db.moneyTemplates.toArray(),
    db.ramadanSeasons.toArray(),
    db.ramadanDays.toArray(),
    db.ramadanNights.toArray(),
    db.notes.toArray(),
    db.weeklyReviews.toArray(),
    db.guitarCourses.toArray(),
    db.guitarGrades.toArray(),
    db.guitarModules.toArray(),
    db.guitarItems.toArray(),
    db.practiceLogs.toArray()
  ])
  const settings = normalizeSettings(
    (() => {
      const row = meta.find((entry) => entry.key === 'settings')
      if (!row) return DEFAULT_SETTINGS
      try {
        return JSON.parse(row.value)
      } catch {
        return DEFAULT_SETTINGS
      }
    })()
  )
  const weeklyFocus = parseWeeklyFocus(meta.find((entry) => entry.key === 'weeklyFocus')?.value ?? null)

  return {
    items,
    habitLogs,
    meta: filterSnapshotMeta(meta),
    sessions,
    settings,
    weeklyFocus,
    namazLogs,
    accounts,
    recurrences,
    semesters,
    subjects,
    slots,
    attendance,
    assessments,
    semesterResults,
    syllabusUnits,
    syllabusChapters,
    exams,
    subtasks,
    tomorrowPlans,
    dailyNotes,
    eveningReviews,
    moneyEntries,
    moneyCategories,
    moneyTemplates,
    ramadanSeasons,
    ramadanDays,
    ramadanNights,
    notes,
    weeklyReviews,
    guitarCourses,
    guitarGrades,
    guitarModules,
    guitarItems,
    practiceLogs
  }
}

async function buildPayload(): Promise<BackupFile> {
  const data = await collectData()
  return {
    app: 'tarteeb',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    lastModifiedAt: lastModifiedFromMeta(data.meta),
    data
  }
}

/** Builds the same JSON export used by Download, without touching the DOM. */
export async function buildBackupFile(
  filename = `tarteeb-backup-${todayKey()}.json`
): Promise<{ file: File; filename: string }> {
  const payload = await buildPayload()
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  return { file: new File([blob], filename, { type: 'application/json' }), filename }
}

function downloadFile(file: File): void {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function markBackupDone(): Promise<void> {
  await setMeta('lastBackupAt', new Date().toISOString())
  // Phase 16a: first-ever backup celebration (flag persists in settings).
  const settings = parseSettings((await db.meta.get('settings'))?.value)
  if (!settings.celebrations.firstBackup) {
    await db.meta.put({
      key: 'settings',
      value: JSON.stringify({
        ...settings,
        celebrations: { ...settings.celebrations, firstBackup: true }
      })
    })
    emitFirstBackupCelebration()
  }
}

/** Existing download behaviour, kept for Settings and the error boundary. */
export async function exportBackup(): Promise<string> {
  const { file, filename } = await buildBackupFile()
  downloadFile(file)
  await markBackupDone()
  return filename
}

/** Password-encrypted backup download (extras 8). */
export async function exportEncryptedBackup(password: string): Promise<string> {
  const { file } = await buildBackupFile()
  const plain = await file.text()
  const encrypted = await encryptBackupText(plain, password)
  const filename = `tarteeb-backup-${todayKey()}.enc.json`
  const blob = new Blob([JSON.stringify(encrypted, null, 2)], { type: 'application/json' })
  downloadFile(new File([blob], filename, { type: 'application/json' }))
  await markBackupDone()
  return filename
}

/**
 * Shares a timestamped backup file. Anything other than a completed share
 * (unsupported, cancelled or failed) falls back to a normal download.
 * A cancelled share is never treated as an error.
 */
export async function shareBackup(): Promise<{ outcome: 'shared' | 'downloaded'; filename: string }> {
  const { file } = await buildBackupFile(backupShareFilename())
  const canShareFiles =
    !isDemoMode() &&
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })

  if (canShareFiles && typeof navigator.share === 'function') {
    try {
      await navigator.share({ files: [file], title: file.name })
      await markBackupDone()
      return { outcome: 'shared', filename: file.name }
    } catch {
      // Cancelled or failed: fall through to the download fallback.
    }
  }

  downloadFile(file)
  await markBackupDone()
  return { outcome: 'downloaded', filename: file.name }
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function nullableIso(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function normalizeItem(raw: Partial<Item>, guitarItemIds: Set<number> = new Set()): Item | null {
  if (!raw || typeof raw.title !== 'string') return null
  const kind = KINDS.includes(raw.kind as ItemKind) ? (raw.kind as ItemKind) : 'task'
  const status = STATUSES.includes(raw.learningStatus as LearningStatus)
    ? (raw.learningStatus as LearningStatus)
    : kind === 'learning'
      ? 'queued'
      : null
  return {
    id: Number(raw.id),
    kind,
    title: raw.title.slice(0, 500),
    note: asString(raw.note),
    projectId: raw.projectId == null ? null : Number(raw.projectId),
    dueDate: raw.dueDate ? asString(raw.dueDate) : null,
    scheduledFor: raw.scheduledFor ? asString(raw.scheduledFor) : null,
    done: Boolean(raw.done),
    completedAt: raw.completedAt ? asString(raw.completedAt) : null,
    nextStep: raw.nextStep ? asString(raw.nextStep) : null,
    watched: Boolean(raw.watched),
    learningStatus: status,
    paused: Boolean(raw.paused),
    reminderAt: nullableIso(raw.reminderAt),
    reminderTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(String(raw.reminderTime)) ? String(raw.reminderTime) : null,
    repeatId: raw.repeatId == null ? null : Number(raw.repeatId),
    repeatMissedCount: Math.max(0, Math.floor(Number(raw.repeatMissedCount) || 0)),
    syllabusChapterId: raw.syllabusChapterId == null ? null : Number(raw.syllabusChapterId),
    scheduledStart:
      typeof raw.scheduledStart === 'string' && /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(raw.scheduledStart)
        ? raw.scheduledStart
        : null,
    durationMin: raw.durationMin == null ? null : clampInt(raw.durationMin, 30, 5, 24 * 60),
    habitScheduleType:
      raw.habitScheduleType === 'weekly' || raw.habitScheduleType === 'weekdays' ? raw.habitScheduleType : raw.habitScheduleType === 'daily' ? 'daily' : null,
    habitTargetPerWeek: raw.habitTargetPerWeek == null ? null : clampInt(raw.habitTargetPerWeek, 1, 1, 7),
    habitWeekdays: Array.isArray(raw.habitWeekdays)
      ? [...new Set(raw.habitWeekdays.filter((d): d is number => typeof d === 'number' && d >= 0 && d <= 6))].slice(0, 7)
      : null,
    pausedUntil:
      typeof raw.pausedUntil === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.pausedUntil) ? raw.pausedUntil : null,
    guitarItemId:
      raw.guitarItemId != null && guitarItemIds.has(Number(raw.guitarItemId)) ? Number(raw.guitarItemId) : null,
    archived: raw.archived === true,
    createdAt: asString(raw.createdAt, new Date().toISOString()),
    updatedAt: asString(raw.updatedAt, new Date().toISOString())
  }
}

function normalizeSession(
  raw: Partial<Session>,
  itemIds: Set<number>,
  projectIds: Set<number>,
  guitarItemIds: Set<number> = new Set()
): Session | null {
  if (!raw || typeof raw.startedAt !== 'string') return null
  const started = new Date(raw.startedAt)
  if (Number.isNaN(started.getTime())) return null
  const duration = Number(raw.durationMinutes)
  if (!Number.isFinite(duration) || duration < 0) return null
  const type = SESSION_TYPES.includes(raw.type as Session['type']) ? (raw.type as Session['type']) : 'focus'
  const linkedTaskId = raw.linkedTaskId == null ? null : Number(raw.linkedTaskId)
  const projectId = raw.projectId == null ? null : Number(raw.projectId)
  const guitarItemId = raw.guitarItemId == null ? null : Number(raw.guitarItemId)
  const id = raw.id == null ? undefined : Number(raw.id)
  return {
    ...(id != null && Number.isFinite(id) ? { id } : {}),
    category: asString(raw.category, 'Study').slice(0, 80) || 'Study',
    linkedTaskId: linkedTaskId != null && itemIds.has(linkedTaskId) ? linkedTaskId : null,
    projectId: projectId != null && projectIds.has(projectId) ? projectId : null,
    guitarItemId: guitarItemId != null && guitarItemIds.has(guitarItemId) ? guitarItemId : null,
    startedAt: started.toISOString(),
    endedAt: raw.endedAt ? asString(raw.endedAt) : null,
    durationMinutes: Math.min(24 * 60, Math.round(duration)),
    type,
    completed: Boolean(raw.completed)
  }
}

function normalizeNamazLog(raw: Partial<NamazLog>): NamazLog | null {
  if (!raw || typeof raw.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) return null
  if (!NAMAZ_KEYS.includes(raw.prayer as NamazKey)) return null
  const status = NAMAZ_STATUSES.includes(raw.status as NamazStatus) ? (raw.status as NamazStatus) : 'ontime'
  return {
    id: `${raw.date}:${raw.prayer}`,
    date: raw.date,
    prayer: raw.prayer as NamazKey,
    status,
    markedAt: nullableIso(raw.markedAt) ?? new Date().toISOString()
  }
}

function normalizeAccount(raw: Partial<Account>): Account | null {
  if (!raw || typeof raw.tool !== 'string' || !raw.tool.trim()) return null
  const status = ACCOUNT_STATUSES.includes(raw.status as AccountStatus)
    ? (raw.status as AccountStatus)
    : 'available'
  const now = new Date().toISOString()
  return {
    id: Number(raw.id),
    tool: raw.tool.trim().slice(0, 80),
    label: asString(raw.label).trim().slice(0, 80),
    identifier: asString(raw.identifier).trim().slice(0, 160),
    plan: asString(raw.plan).trim().slice(0, 80),
    status,
    resetAt: nullableIso(raw.resetAt),
    lastUsedAt: typeof raw.lastUsedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.lastUsedAt)
      ? raw.lastUsedAt
      : null,
    notes: asString(raw.notes).slice(0, 1000),
    hideEmail: raw.hideEmail !== false,
    createdAt: asString(raw.createdAt, now),
    updatedAt: asString(raw.updatedAt, now)
  }
}

import i18n from '../i18n'

function normalizePayload(raw: unknown, options?: { allowEmpty?: boolean }): ParsedBackup {
  if (!raw || typeof raw !== 'object') throw new Error(i18n.t('errors.backupEmpty'))
  const root = raw as Record<string, unknown>
  if (root.app !== 'tarteeb') throw new Error(i18n.t('errors.backupForeign'))

  const nested = root.data && typeof root.data === 'object' ? (root.data as Record<string, unknown>) : null
  const legacy = nested == null
  const schemaVersion = Number(nested ? root.schemaVersion ?? root.version : root.version ?? 1)
  if (!Number.isInteger(schemaVersion) || schemaVersion < 1 || schemaVersion > SCHEMA_VERSION) {
    throw new Error(i18n.t('errors.backupVersion'))
  }

  const source = (nested ?? root) as Partial<BackupData>
  if (!Array.isArray(source.items) || !Array.isArray(source.habitLogs)) {
    throw new Error(i18n.t('errors.backupIncomplete'))
  }

  const guitarItemIds = new Set(
    (Array.isArray(source.guitarItems) ? source.guitarItems : [])
      .map((g) => Number((g as Partial<GuitarItem>)?.id))
      .filter((id) => Number.isFinite(id))
  )

  const items = source.items
    .map((item) => normalizeItem(item as Partial<Item>, guitarItemIds))
    .filter((item): item is Item => item != null && Number.isFinite(item.id))

  const ids = new Set(items.map((item) => item.id))
  const projectIds = new Set(items.filter((item) => item.kind === 'project').map((item) => item.id))
  const habitLogs = source.habitLogs
    .filter(
      (log) =>
        log &&
        Number.isFinite(Number(log.habitId)) &&
        ids.has(Number(log.habitId)) &&
        typeof log.date === 'string'
    )
    .map<HabitLog>((log) => ({
      id: log.id,
      habitId: Number(log.habitId),
      date: log.date,
      note: typeof log.note === 'string' ? log.note.slice(0, 200) : '',
      status: log.status === 'skipped' ? 'skipped' : 'done'
    }))

  const sessions = (Array.isArray(source.sessions) ? source.sessions : [])
    .map((session) => normalizeSession(session as Partial<Session>, ids, projectIds, guitarItemIds))
    .filter((session): session is Session => session != null)

  // v1/v2 backups have no namaz/account data — normalize to empty arrays.
  const namazLogs = (Array.isArray(source.namazLogs) ? source.namazLogs : [])
    .map((log) => normalizeNamazLog(log as Partial<NamazLog>))
    .filter((log): log is NamazLog => log != null)

  const accounts = (Array.isArray(source.accounts) ? source.accounts : [])
    .map((account) => normalizeAccount(account as Partial<Account>))
    .filter((account): account is Account => account != null && Number.isFinite(account.id))

  const recurrences = (Array.isArray(source.recurrences) ? source.recurrences : [])
    .map((rec) => normalizeRecurrence(rec as Partial<Recurrence>))
    .filter((rec): rec is Recurrence => rec != null && Number.isFinite(rec.id!))

  const semesters = (Array.isArray(source.semesters) ? source.semesters : [])
    .map((sem) => normalizeSemester(sem as Partial<Semester>))
    .filter((sem): sem is Semester => sem != null && Number.isFinite(sem.id!))

  const subjects = (Array.isArray(source.subjects) ? source.subjects : [])
    .map((sub) => normalizeSubject(sub as Partial<Subject>))
    .filter((sub): sub is Subject => sub != null && Number.isFinite(sub.id!))

  const slots = (Array.isArray(source.slots) ? source.slots : [])
    .map((slot) => normalizeSlot(slot as Partial<Slot>))
    .filter((slot): slot is Slot => slot != null && Number.isFinite(slot.id!))

  const attendance = (Array.isArray(source.attendance) ? source.attendance : [])
    .map((att) => normalizeAttendance(att as Partial<Attendance>))
    .filter((att): att is Attendance => att != null && Number.isFinite(att.id!))

  const assessments = (Array.isArray(source.assessments) ? source.assessments : [])
    .map((assess) => normalizeAssessment(assess as Partial<Assessment>))
    .filter((assess): assess is Assessment => assess != null && Number.isFinite(assess.id!))

  const semesterResults = (Array.isArray(source.semesterResults) ? source.semesterResults : [])
    .map((res) => normalizeSemesterResult(res as Partial<SemesterResult>))
    .filter((res): res is SemesterResult => res != null && Number.isFinite(res.id!))

  const subjectById = new Map(subjects.map((subject) => [subject.id!, subject]))

  const syllabusUnits = (Array.isArray(source.syllabusUnits) ? source.syllabusUnits : [])
    .map((unit) => normalizeSyllabusUnit(unit as Partial<SyllabusUnit>))
    .filter((unit): unit is SyllabusUnit => {
      if (unit == null || !Number.isFinite(unit.id!)) return false
      const subject = subjectById.get(unit.subjectId)
      if (!subject) return false
      unit.semesterId = subject.semesterId
      return true
    })
  const unitById = new Map(syllabusUnits.map((unit) => [unit.id!, unit]))

  const syllabusChapters = (Array.isArray(source.syllabusChapters) ? source.syllabusChapters : [])
    .map((chapter) => normalizeSyllabusChapter(chapter as Partial<SyllabusChapter>))
    .filter((chapter): chapter is SyllabusChapter => {
      if (chapter == null || !Number.isFinite(chapter.id!)) return false
      const unit = unitById.get(chapter.unitId)
      if (!unit) return false
      chapter.subjectId = unit.subjectId
      chapter.semesterId = unit.semesterId
      return true
    })
  const chapterIds = new Set(syllabusChapters.map((chapter) => chapter.id!))

  const exams = (Array.isArray(source.exams) ? source.exams : [])
    .map((exam) => normalizeExam(exam as Partial<Exam>))
    .filter((exam): exam is Exam => {
      if (exam == null || !Number.isFinite(exam.id!)) return false
      const subject = subjectById.get(exam.subjectId)
      if (!subject) return false
      exam.semesterId = subject.semesterId
      return true
    })

  const subtasksByItem = new Map<number, Subtask[]>()
  for (const raw of Array.isArray(source.subtasks) ? source.subtasks : []) {
    const subtask = normalizeSubtask(raw as Partial<Subtask>)
    if (!subtask || !Number.isFinite(subtask.id!) || !ids.has(subtask.itemId)) continue
    const list = subtasksByItem.get(subtask.itemId) ?? []
    if (list.length >= MAX_SUBTASKS) continue
    list.push(subtask)
    subtasksByItem.set(subtask.itemId, list)
  }
  const subtasks = [...subtasksByItem.values()].flat().sort((a, b) => a.order - b.order)
  const tomorrowPlans = (Array.isArray(source.tomorrowPlans) ? source.tomorrowPlans : [])
    .map((plan) => normalizeTomorrowPlan(plan as Partial<TomorrowPlan>))
    .filter((plan): plan is TomorrowPlan => plan != null && Number.isFinite(plan.id!))
  const dailyNotes = (Array.isArray(source.dailyNotes) ? source.dailyNotes : [])
    .map((note) => normalizeDailyNote(note as Partial<DailyNote>))
    .filter((note): note is DailyNote => note != null && Number.isFinite(note.id!))
  const eveningReviews = (Array.isArray(source.eveningReviews) ? source.eveningReviews : [])
    .map((review) => normalizeEveningReview(review as Partial<EveningReview>))
    .filter((review): review is EveningReview => review != null && Number.isFinite(review.id!))
  const notes = (Array.isArray(source.notes) ? source.notes : [])
    .map((note) => normalizeNote(note as Partial<Note>))
    .filter((note): note is Note => note != null && Number.isFinite(note.id!))
  const weeklyReviews = (Array.isArray(source.weeklyReviews) ? source.weeklyReviews : [])
    .map((review) => normalizeWeeklyReview(review as Partial<WeeklyReview>))
    .filter((review): review is WeeklyReview => review != null)
  // Notes whose parent didn't survive the file become unattached.
  const noteParentIds: Record<string, Set<number>> = {
    project: new Set(items.filter((i) => i.kind === 'project').map((i) => i.id!)),
    subject: new Set(subjects.map((s) => s.id!)),
    chapter: chapterIds,
    item: new Set(items.map((i) => i.id!))
  }
  for (const note of notes) {
    if (
      note.parentType &&
      note.parentId != null &&
      !noteParentIds[note.parentType].has(note.parentId)
    ) {
      note.parentType = null
      note.parentId = null
    }
  }
  const guitarCourses = (Array.isArray(source.guitarCourses) ? source.guitarCourses : [])
    .map((c) => normalizeGuitarCourse(c as Partial<GuitarCourse>))
    .filter((c): c is GuitarCourse => c != null && Number.isFinite(c.id!))
  const guitarCourseIds = new Set(guitarCourses.map((c) => c.id!))
  const guitarGrades = (Array.isArray(source.guitarGrades) ? source.guitarGrades : [])
    .map((g) => normalizeGuitarGrade(g as Partial<GuitarGrade>))
    .filter((g): g is GuitarGrade => g != null && Number.isFinite(g.id!) && guitarCourseIds.has(g.courseId))
  const guitarGradeIds = new Set(guitarGrades.map((g) => g.id!))
  const guitarModules = (Array.isArray(source.guitarModules) ? source.guitarModules : [])
    .map((m) => normalizeGuitarModule(m as Partial<GuitarModule>))
    .filter(
      (m): m is GuitarModule =>
        m != null &&
        Number.isFinite(m.id!) &&
        guitarCourseIds.has(m.courseId) &&
        (m.gradeId == null || guitarGradeIds.has(m.gradeId))
    )
  const guitarModuleIds = new Set(guitarModules.map((m) => m.id!))
  const guitarItems = (Array.isArray(source.guitarItems) ? source.guitarItems : [])
    .map((i) => normalizeGuitarItem(i as Partial<GuitarItem>))
    .filter(
      (i): i is GuitarItem =>
        i != null &&
        Number.isFinite(i.id!) &&
        guitarCourseIds.has(i.courseId) &&
        guitarModuleIds.has(i.moduleId)
    )
    .map((i) => ({ ...i, gradeId: i.gradeId != null && guitarGradeIds.has(i.gradeId) ? i.gradeId : null }))
  const guitarItemIdSet = new Set(guitarItems.map((i) => i.id!))
  for (const course of guitarCourses) {
    if (course.currentItemId != null && !guitarItemIdSet.has(course.currentItemId)) {
      course.currentItemId = null
    }
  }
  const practiceLogs = (Array.isArray(source.practiceLogs) ? source.practiceLogs : [])
    .map((l) => normalizePracticeLog(l as Partial<PracticeLog>))
    .filter((l): l is PracticeLog => l != null && Number.isFinite(l.id!))
    .map((l) => ({
      ...l,
      itemId: l.itemId != null && guitarItemIdSet.has(l.itemId) ? l.itemId : null,
      moduleId: l.moduleId != null && guitarModuleIds.has(l.moduleId) ? l.moduleId : null
    }))

  const moneyCategories = (Array.isArray(source.moneyCategories) ? source.moneyCategories : [])
    .map((category) => normalizeMoneyCategory(category as Partial<MoneyCategory>))
    .filter((category): category is MoneyCategory => category != null && Number.isFinite(category.id!))
  const categoryIds = new Set(moneyCategories.map((category) => category.id!))
  const moneyTemplatesRaw = (Array.isArray(source.moneyTemplates) ? source.moneyTemplates : [])
    .map((template) => normalizeMoneyTemplate(template as Partial<MoneyTemplate>))
    .filter((template): template is MoneyTemplate => template != null && Number.isFinite(template.id!))
  const moneyTemplates = moneyTemplatesRaw.filter((template) => categoryIds.has(template.categoryId))
  const templateIds = new Set(moneyTemplates.map((template) => template.id!))
  const moneyEntries = (Array.isArray(source.moneyEntries) ? source.moneyEntries : [])
    .map((entry) => normalizeMoneyEntry(entry as Partial<MoneyEntry>))
    .filter((entry): entry is MoneyEntry => entry != null && Number.isFinite(entry.id!))
    .filter((entry) => categoryIds.has(entry.categoryId) && (entry.templateId == null || templateIds.has(entry.templateId)))
  for (const item of items) {
    if (item.syllabusChapterId != null && !chapterIds.has(item.syllabusChapterId)) {
      item.syllabusChapterId = null
    }
  }

  // Guard: projects referenced by tasks may have been archived out of the file.
  for (const item of items) {
    if (item.projectId != null && !ids.has(item.projectId)) item.projectId = null
  }

  if (items.length === 0 && !options?.allowEmpty) {
    throw new Error(i18n.t('errors.backupNoItems'))
  }

  const ramadanSeasons = (Array.isArray(source.ramadanSeasons) ? source.ramadanSeasons : [])
    .map((row) => normalizeRamadanSeason(row as Partial<RamadanSeason>))
    .filter((row): row is RamadanSeason => row != null)
  const ramadanDays = (Array.isArray(source.ramadanDays) ? source.ramadanDays : [])
    .map((row) => normalizeRamadanDay(row as Partial<RamadanDay>))
    .filter((row): row is RamadanDay => row != null)
  const ramadanNights = (Array.isArray(source.ramadanNights) ? source.ramadanNights : [])
    .map((row) => normalizeRamadanNight(row as Partial<RamadanNight>))
    .filter((row): row is RamadanNight => row != null)

  const settings = source.settings == null ? DEFAULT_SETTINGS : normalizeSettings(source.settings)
  const metaArray = (Array.isArray(source.meta) ? source.meta : []).filter(
    (entry): entry is Meta => !!entry && typeof entry.key === 'string' && typeof entry.value === 'string'
  )
  const lastModifiedAt =
    nullableIso(root.lastModifiedAt) ?? lastModifiedFromMeta(metaArray)
  const weeklyFocus =
    source.weeklyFocus == null
      ? parseWeeklyFocus(metaArray.find((entry) => entry.key === 'weeklyFocus')?.value ?? null)
      : parseWeeklyFocus(JSON.stringify(source.weeklyFocus))
  if (weeklyFocus?.projectId != null && !projectIds.has(weeklyFocus.projectId)) {
    weeklyFocus.projectId = null
  }

  const exportedAt =
    typeof root.exportedAt === 'string' && !Number.isNaN(new Date(root.exportedAt).getTime())
      ? new Date(root.exportedAt).toISOString()
      : new Date().toISOString()

  return {
    data: {
      items,
      habitLogs,
      meta: filterSnapshotMeta(metaArray),
      sessions,
      settings,
      weeklyFocus,
      namazLogs,
      accounts,
      recurrences,
      semesters,
      subjects,
      slots,
      attendance,
      assessments,
      semesterResults,
      syllabusUnits,
      syllabusChapters,
      exams,
      subtasks,
      tomorrowPlans,
      dailyNotes,
      eveningReviews,
      moneyEntries,
      moneyCategories,
      moneyTemplates,
      ramadanSeasons,
      ramadanDays,
      ramadanNights,
      notes,
      weeklyReviews,
      guitarCourses,
      guitarGrades,
      guitarModules,
      guitarItems,
      practiceLogs
    },
    counts: {
      items: items.length,
      tasks: items.filter((item) => item.kind === 'task').length,
      habitLogs: habitLogs.length,
      sessions: sessions.length,
      namazLogs: namazLogs.length,
      accounts: accounts.length,
      recurrences: recurrences.length,
      semesters: semesters.length,
      subjects: subjects.length,
      slots: slots.length,
      attendance: attendance.length,
      assessments: assessments.length,
      semesterResults: semesterResults.length,
      syllabusUnits: syllabusUnits.length,
      syllabusChapters: syllabusChapters.length,
      exams: exams.length,
      subtasks: subtasks.length,
      tomorrowPlans: tomorrowPlans.length,
      dailyNotes: dailyNotes.length,
      eveningReviews: eveningReviews.length,
      moneyEntries: moneyEntries.length,
      moneyCategories: moneyCategories.length,
      moneyTemplates: moneyTemplates.length,
      ramadanSeasons: ramadanSeasons.length,
      ramadanDays: ramadanDays.length,
      ramadanNights: ramadanNights.length,
      notes: notes.length,
      weeklyReviews: weeklyReviews.length,
      guitarCourses: guitarCourses.length,
      guitarGrades: guitarGrades.length,
      guitarModules: guitarModules.length,
      guitarItems: guitarItems.length,
      practiceLogs: practiceLogs.length
    },
    exportedAt,
    lastModifiedAt,
    schemaVersion,
    legacy
  }
}

async function readFileJson(file: File, password?: string): Promise<unknown> {
  let text: string
  try {
    text = await file.text()
  } catch {
    throw new Error(i18n.t('errors.backupRead'))
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error(i18n.t('errors.backupJson'))
  }
  if (isEncryptedBackup(parsed)) {
    if (!password) throw new Error(i18n.t('errors.backupPasswordNeeded'))
    let plain: string
    try {
      plain = await decryptBackupText(parsed, password)
    } catch {
      throw new Error(i18n.t('errors.backupPasswordWrong'))
    }
    try {
      return JSON.parse(plain)
    } catch {
      throw new Error(i18n.t('errors.backupJson'))
    }
  }
  return parsed
}

export async function previewBackup(file: File, password?: string): Promise<BackupPreview> {
  const parsed = normalizePayload(await readFileJson(file, password))
  return {
    file,
    fileName: file.name,
    exportedAt: parsed.exportedAt,
    lastModifiedAt: parsed.lastModifiedAt,
    schemaVersion: parsed.schemaVersion,
    legacy: parsed.legacy,
    ...parsed.counts
  }
}

async function saveImportSnapshot(): Promise<void> {
  const data = await collectData()
  const snapshot: BackupFile = {
    app: 'tarteeb',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    lastModifiedAt: lastModifiedFromMeta(data.meta),
    data
  }
  await db.meta.put({ key: SNAPSHOT_KEY, value: JSON.stringify(snapshot) })
  await db.meta.put({ key: SNAPSHOT_AT_KEY, value: new Date().toISOString() })
}

/**
 * Every table the import reads or writes. The snapshot and the replacement
 * rows share one transaction, so a failed write leaves both the data and the
 * undo point exactly as they were.
 */
const IMPORT_TABLES = [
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
  db.eveningReviews,
  db.moneyEntries,
  db.moneyCategories,
  db.moneyTemplates,
  db.ramadanSeasons,
  db.ramadanDays,
  db.ramadanNights,
  db.notes,
  db.weeklyReviews,
  db.guitarCourses,
  db.guitarGrades,
  db.guitarModules,
  db.guitarItems,
  db.practiceLogs
]

export async function importBackup(file: File, password?: string): Promise<BackupCounts> {
  const parsed = normalizePayload(await readFileJson(file, password))
  pauseLastModifiedTracking()
  try {
    await db.transaction('rw', IMPORT_TABLES, async () => {
      await saveImportSnapshot()
      await writePayload(parsed, true)
    })
  } finally {
    resumeLastModifiedTracking()
  }
  return parsed.counts
}

export async function hasImportSnapshot(): Promise<boolean> {
  return (await db.meta.get(SNAPSHOT_KEY)) != null
}

export async function undoImport(): Promise<BackupCounts> {
  const row = await db.meta.get(SNAPSHOT_KEY)
  if (!row) throw new Error(i18n.t('errors.undoMissing'))
  const raw = JSON.parse(row.value) as unknown
  const parsed = normalizePayload(raw, { allowEmpty: true })
  pauseLastModifiedTracking()
  try {
    await writePayload(parsed, false)
    await db.meta.delete(SNAPSHOT_KEY)
    await db.meta.delete(SNAPSHOT_AT_KEY)
  } finally {
    resumeLastModifiedTracking()
  }
  return parsed.counts
}

function normalizeRecurrence(raw: Partial<Recurrence>): Recurrence | null {
  if (!raw || typeof raw.title !== 'string') return null
  const now = new Date().toISOString()
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    type: raw.type === 'daily' || raw.type === 'weekly' || raw.type === 'monthly' || raw.type === 'every_n_days' || raw.type === 'every_n_weeks'
      ? (raw.type as Recurrence['type'])
      : 'daily',
    interval: Math.max(1, Number(raw.interval) || 1),
    weekdays: Array.isArray(raw.weekdays) ? raw.weekdays.filter((d): d is number => typeof d === 'number') : [],
    monthDay: raw.monthDay == null ? null : Number(raw.monthDay),
    endDate: raw.endDate ? asString(raw.endDate) : null,
    title: raw.title.slice(0, 200),
    note: asString(raw.note),
    projectId: raw.projectId == null ? null : Number(raw.projectId),
    reminderTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(String(raw.reminderTime)) ? String(raw.reminderTime) : null,
    active: raw.active !== false,
    createdAt: asString(raw.createdAt, now),
    updatedAt: asString(raw.updatedAt, now)
  }
}

function normalizeSemester(raw: Partial<Semester>): Semester | null {
  if (!raw || typeof raw.label !== 'string') return null
  const now = new Date().toISOString()
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    label: raw.label.slice(0, 100),
    isCurrent: raw.isCurrent === true,
    createdAt: asString(raw.createdAt, now),
    archivedAt: raw.archivedAt ? asString(raw.archivedAt) : null
  }
}

function normalizeSubject(raw: Partial<Subject>): Subject | null {
  if (!raw || typeof raw.name !== 'string') return null
  const now = new Date().toISOString()
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    semesterId: Number(raw.semesterId) || 0,
    name: raw.name.slice(0, 100),
    code: asString(raw.code).slice(0, 20),
    type: raw.type === 'lab' ? 'lab' : 'theory',
    credits: Math.max(0, Math.min(10, Math.floor(Number(raw.credits) || 0))),
    teacher: raw.teacher ? asString(raw.teacher).slice(0, 100) : null,
    color: /^#[0-9A-Fa-f]{6}$/.test(String(raw.color)) ? String(raw.color) : DEFAULT_SUBJECT_COLOR,
    archived: raw.archived === true,
    createdAt: asString(raw.createdAt, now),
    updatedAt: asString(raw.updatedAt, now),
    attendanceTarget: raw.attendanceTarget == null ? null : clampInt(raw.attendanceTarget, 75, 1, 100),
    manualAttended: Math.max(0, Math.floor(Number(raw.manualAttended) || 0)),
    manualTotal: Math.max(0, Math.floor(Number(raw.manualTotal) || 0)),
    grade: raw.grade ? asString(raw.grade).slice(0, 10) : null
  }
}

function normalizeSlot(raw: Partial<Slot>): Slot | null {
  if (!raw || typeof raw.weekday !== 'number' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(raw.startTime)) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(raw.endTime))) return null
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    semesterId: Number(raw.semesterId) || 0,
    subjectId: Number(raw.subjectId) || 0,
    weekday: raw.weekday,
    startTime: String(raw.startTime),
    endTime: String(raw.endTime),
    room: raw.room ? asString(raw.room).slice(0, 50) : null
  }
}

function normalizeAttendance(raw: Partial<Attendance>): Attendance | null {
  if (!raw || typeof raw.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) return null
  if (raw.status !== 'present' && raw.status !== 'absent' && raw.status !== 'cancelled') return null
  const now = new Date().toISOString()
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    semesterId: Number(raw.semesterId) || 0,
    subjectId: Number(raw.subjectId) || 0,
    slotId: raw.slotId == null ? null : Number(raw.slotId),
    date: raw.date,
    status: raw.status,
    markedAt: nullableIso(raw.markedAt) ?? now,
    updatedAt: asString(raw.updatedAt, now)
  }
}

function normalizeAssessment(raw: Partial<Assessment>): Assessment | null {
  if (!raw || typeof raw.name !== 'string') return null
  const now = new Date().toISOString()
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    semesterId: Number(raw.semesterId) || 0,
    subjectId: Number(raw.subjectId) || 0,
    name: raw.name.slice(0, 100),
    obtained: Math.max(0, Number(raw.obtained) || 0),
    max: Math.max(0, Number(raw.max) || 0),
    weightage: Math.max(0, Math.min(100, Number(raw.weightage) || 0)),
    createdAt: asString(raw.createdAt, now),
    updatedAt: asString(raw.updatedAt, now)
  }
}

function normalizeSemesterResult(raw: Partial<SemesterResult>): SemesterResult | null {
  if (!raw || typeof raw.label !== 'string') return null
  const now = new Date().toISOString()
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    semesterId: raw.semesterId == null ? null : Number(raw.semesterId),
    label: raw.label.slice(0, 100),
    credits: Math.max(0, Math.floor(Number(raw.credits) || 0)),
    sgpa: Math.max(0, Math.min(10, Number(raw.sgpa) || 0)),
    isManual: raw.isManual === true,
    createdAt: asString(raw.createdAt, now),
    updatedAt: asString(raw.updatedAt, now)
  }
}

function normalizeSyllabusUnit(raw: Partial<SyllabusUnit>): SyllabusUnit | null {
  if (!raw || typeof raw.title !== 'string' || !raw.title.trim()) return null
  const now = new Date().toISOString()
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    subjectId: Number(raw.subjectId) || 0,
    semesterId: Number(raw.semesterId) || 0,
    title: raw.title.trim().slice(0, 200),
    order: Math.max(0, Math.floor(Number(raw.order) || 0)),
    createdAt: asString(raw.createdAt, now),
    updatedAt: asString(raw.updatedAt, now)
  }
}

function normalizeSyllabusChapter(raw: Partial<SyllabusChapter>): SyllabusChapter | null {
  if (!raw || typeof raw.title !== 'string' || !raw.title.trim()) return null
  const now = new Date().toISOString()
  const status = SYLLABUS_STATUSES.includes(raw.status as SyllabusChapter['status'])
    ? (raw.status as SyllabusChapter['status'])
    : 'not_started'
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    unitId: Number(raw.unitId) || 0,
    subjectId: Number(raw.subjectId) || 0,
    semesterId: Number(raw.semesterId) || 0,
    title: raw.title.trim().slice(0, 200),
    note: asString(raw.note).slice(0, 1000),
    status,
    order: Math.max(0, Math.floor(Number(raw.order) || 0)),
    createdAt: asString(raw.createdAt, now),
    updatedAt: asString(raw.updatedAt, now)
  }
}

function normalizeExam(raw: Partial<Exam>): Exam | null {
  if (!raw || typeof raw.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) return null
  const kind = EXAM_KINDS.includes(raw.kind as Exam['kind'])
    ? (raw.kind as Exam['kind'])
    : 'other'
  const now = new Date().toISOString()
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    subjectId: Number(raw.subjectId) || 0,
    semesterId: Number(raw.semesterId) || 0,
    kind,
    customName: raw.customName ? asString(raw.customName).slice(0, 100) : null,
    date: raw.date,
    startTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(String(raw.startTime)) ? String(raw.startTime) : null,
    room: raw.room ? asString(raw.room).slice(0, 80) : null,
    notes: asString(raw.notes).slice(0, 1000),
    createdAt: asString(raw.createdAt, now),
    updatedAt: asString(raw.updatedAt, now)
  }
}

function normalizeSubtask(raw: Partial<Subtask>): Subtask | null {
  if (!raw || typeof raw.title !== 'string' || !raw.title.trim()) return null
  const now = new Date().toISOString()
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    itemId: Number(raw.itemId) || 0,
    title: raw.title.trim().slice(0, 200),
    done: Boolean(raw.done),
    order: Math.max(0, Math.floor(Number(raw.order) || 0)),
    createdAt: asString(raw.createdAt, now),
    updatedAt: asString(raw.updatedAt, now)
  }
}

function normalizeTomorrowPlan(raw: Partial<TomorrowPlan>): TomorrowPlan | null {
  if (!raw || typeof raw.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) return null
  const now = new Date().toISOString()
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    date: raw.date,
    itemIds: Array.isArray(raw.itemIds) ? raw.itemIds.filter((id): id is number => typeof id === 'number').slice(0, 200) : [],
    createdAt: asString(raw.createdAt, now),
    updatedAt: asString(raw.updatedAt, now)
  }
}

function normalizeDailyNote(raw: Partial<DailyNote>): DailyNote | null {
  if (!raw || typeof raw.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) return null
  const now = new Date().toISOString()
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    date: raw.date,
    note: asString(raw.note).slice(0, 1000),
    updatedAt: asString(raw.updatedAt, now)
  }
}

function normalizeEveningReview(raw: Partial<EveningReview>): EveningReview | null {
  if (!raw || typeof raw.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) return null
  const now = new Date().toISOString()
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    date: raw.date,
    done: Boolean(raw.done),
    updatedAt: asString(raw.updatedAt, now)
  }
}

const NOTE_PARENT_TYPES = new Set(['project', 'subject', 'chapter', 'item'])

function normalizeNote(raw: Partial<Note>): Note | null {
  if (!raw || typeof raw.body !== 'string') return null
  const now = new Date().toISOString()
  const parentType =
    typeof raw.parentType === 'string' && NOTE_PARENT_TYPES.has(raw.parentType)
      ? (raw.parentType as Note['parentType'])
      : null
  const parentId =
    parentType && typeof raw.parentId === 'number' && Number.isFinite(raw.parentId) ? raw.parentId : null
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    title: asString(raw.title).slice(0, 500),
    body: raw.body.slice(0, 20_000),
    parentType: parentId == null ? null : parentType,
    parentId,
    pinned: raw.pinned === true,
    createdAt: asString(raw.createdAt, now),
    updatedAt: asString(raw.updatedAt, now)
  }
}

function normalizeWeeklyReview(raw: Partial<WeeklyReview>): WeeklyReview | null {
  if (!raw || typeof raw.weekStart !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.weekStart)) return null
  const answers = (raw.answers && typeof raw.answers === 'object' ? raw.answers : {}) as Partial<WeeklyReview['answers']>
  const goals = (Array.isArray(raw.goals) ? raw.goals : [])
    .filter((g): g is WeeklyReview['goals'][number] => !!g && typeof g === 'object' && typeof (g as { text?: unknown }).text === 'string')
    .slice(0, 3)
    .map((g, i) => ({
      id: typeof g.id === 'string' && g.id ? g.id : `goal-${i}`,
      text: String(g.text).slice(0, 200),
      done: g.done === true
    }))
  const snap = (raw.snapshot && typeof raw.snapshot === 'object' ? raw.snapshot : null) as Partial<WeeklyReviewSnapshot> | null
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
  return {
    weekStart: raw.weekStart,
    completedAt: typeof raw.completedAt === 'string' ? raw.completedAt : null,
    answers: {
      wentWell: asString(answers.wentWell).slice(0, 2000),
      gotInTheWay: asString(answers.gotInTheWay).slice(0, 2000),
      changeOne: asString(answers.changeOne).slice(0, 2000)
    },
    goals,
    focusProjectId: typeof raw.focusProjectId === 'number' && Number.isFinite(raw.focusProjectId) ? raw.focusProjectId : null,
    snapshot: snap
      ? {
          focusMinutes: num(snap.focusMinutes),
          focusDeltaMinutes: num(snap.focusDeltaMinutes),
          goalMetDays: num(snap.goalMetDays),
          tasksDone: num(snap.tasksDone),
          habitPercent: num(snap.habitPercent),
          belowTargetSubjects: Array.isArray(snap.belowTargetSubjects)
            ? snap.belowTargetSubjects.filter((s): s is string => typeof s === 'string').slice(0, 50)
            : [],
          examsNext14Days: num(snap.examsNext14Days),
          staleProjects: num(snap.staleProjects),
          lastWeekGoalsDone: num(snap.lastWeekGoalsDone),
          lastWeekGoalsTotal: num(snap.lastWeekGoalsTotal),
          prayerLine: typeof snap.prayerLine === 'string' ? snap.prayerLine : null
        }
      : null
  }
}

const GUITAR_ITEM_TYPES = new Set(['lesson', 'practice', 'song', 'exercise', 'other'])
const GUITAR_STATUSES = new Set(['notStarted', 'watched', 'practising', 'comfortable'])

function normalizeGuitarCourse(raw: Partial<GuitarCourse>): GuitarCourse | null {
  if (!raw || typeof raw.name !== 'string' || !raw.name.trim()) return null
  const now = new Date().toISOString()
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    name: raw.name.trim().slice(0, 200),
    provider: asString(raw.provider).slice(0, 200),
    url: asString(raw.url).slice(0, 500),
    archived: raw.archived === true,
    currentItemId:
      typeof raw.currentItemId === 'number' && Number.isFinite(raw.currentItemId) ? raw.currentItemId : null,
    createdAt: asString(raw.createdAt, now),
    updatedAt: asString(raw.updatedAt, now)
  }
}

function normalizeGuitarGrade(raw: Partial<GuitarGrade>): GuitarGrade | null {
  if (!raw || typeof raw.title !== 'string' || !raw.title.trim()) return null
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    courseId: Number(raw.courseId),
    title: raw.title.trim().slice(0, 200),
    order: Math.max(0, Math.floor(Number(raw.order) || 0))
  }
}

function normalizeGuitarModule(raw: Partial<GuitarModule>): GuitarModule | null {
  if (!raw || typeof raw.title !== 'string' || !raw.title.trim()) return null
  const checklist = (Array.isArray(raw.checklist) ? raw.checklist : [])
    .filter((r): r is NonNullable<typeof r> => !!r && typeof r === 'object' && typeof (r as { text?: unknown }).text === 'string')
    .slice(0, 50)
    .map((r, i) => ({
      id: typeof r.id === 'string' && r.id ? r.id : `row-${i}`,
      text: String(r.text).slice(0, 200),
      done: r.done === true
    }))
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    courseId: Number(raw.courseId),
    gradeId: typeof raw.gradeId === 'number' && Number.isFinite(raw.gradeId) ? raw.gradeId : null,
    title: raw.title.trim().slice(0, 200),
    order: Math.max(0, Math.floor(Number(raw.order) || 0)),
    done: raw.done === true,
    checklist,
    note: asString(raw.note).slice(0, 2000)
  }
}

function normalizeGuitarItem(raw: Partial<GuitarItem>): GuitarItem | null {
  if (!raw || typeof raw.title !== 'string' || !raw.title.trim()) return null
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    courseId: Number(raw.courseId),
    gradeId: typeof raw.gradeId === 'number' && Number.isFinite(raw.gradeId) ? raw.gradeId : null,
    moduleId: Number(raw.moduleId),
    title: raw.title.trim().slice(0, 200),
    type: GUITAR_ITEM_TYPES.has(raw.type as string) ? (raw.type as GuitarItem['type']) : 'lesson',
    status: GUITAR_STATUSES.has(raw.status as string) ? (raw.status as GuitarItem['status']) : 'notStarted',
    url: asString(raw.url).slice(0, 500),
    targetBpm:
      typeof raw.targetBpm === 'number' && Number.isFinite(raw.targetBpm) ? Math.round(raw.targetBpm) : null,
    order: Math.max(0, Math.floor(Number(raw.order) || 0))
  }
}

function normalizePracticeLog(raw: Partial<PracticeLog>): PracticeLog | null {
  if (!raw || typeof raw.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) return null
  const minutes = Number(raw.minutes)
  if (!Number.isFinite(minutes) || minutes < 0) return null
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    date: raw.date,
    minutes: Math.round(minutes),
    itemId: typeof raw.itemId === 'number' && Number.isFinite(raw.itemId) ? raw.itemId : null,
    moduleId: typeof raw.moduleId === 'number' && Number.isFinite(raw.moduleId) ? raw.moduleId : null,
    bpm: typeof raw.bpm === 'number' && Number.isFinite(raw.bpm) ? Math.round(raw.bpm) : null,
    metricLabel: asString(raw.metricLabel).slice(0, 60),
    metricValue:
      typeof raw.metricValue === 'number' && Number.isFinite(raw.metricValue) ? raw.metricValue : null,
    metricUnit: asString(raw.metricUnit).slice(0, 20),
    note: asString(raw.note).slice(0, 500),
    createdAt: asString(raw.createdAt, new Date().toISOString())
  }
}

function normalizeMoneyCategory(raw: Partial<MoneyCategory>): MoneyCategory | null {
  if (!raw || typeof raw.name !== 'string' || !raw.name.trim()) return null
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    name: raw.name.trim().slice(0, 60),
    archived: raw.archived === true,
    order: Math.max(0, Math.floor(Number(raw.order) || 0))
  }
}

function normalizeMoneyTemplate(raw: Partial<MoneyTemplate>): MoneyTemplate | null {
  if (!raw || typeof raw.startDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.startDate)) return null
  const amount = Math.floor(Number(raw.amountPaise) || 0)
  const now = new Date().toISOString()
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    amountPaise: Math.max(0, amount),
    type: raw.type === 'income' ? 'income' : 'expense',
    categoryId: Number(raw.categoryId) || 0,
    note: asString(raw.note).slice(0, 500),
    cadence: raw.cadence === 'monthly' ? 'monthly' : 'weekly',
    startDate: raw.startDate,
    paused: raw.paused === true,
    createdAt: asString(raw.createdAt, now),
    updatedAt: asString(raw.updatedAt, now)
  }
}

function normalizeMoneyEntry(raw: Partial<MoneyEntry>): MoneyEntry | null {
  if (!raw || typeof raw.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date)) return null
  const now = new Date().toISOString()
  return {
    id: raw.id == null ? undefined : Number(raw.id),
    amountPaise: Math.max(0, Math.floor(Number(raw.amountPaise) || 0)),
    type: raw.type === 'income' ? 'income' : 'expense',
    categoryId: Number(raw.categoryId) || 0,
    date: raw.date,
    note: asString(raw.note).slice(0, 500),
    templateId: raw.templateId == null ? null : Number(raw.templateId),
    occurrenceDate:
      typeof raw.occurrenceDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.occurrenceDate)
        ? raw.occurrenceDate
        : null,
    createdAt: asString(raw.createdAt, now),
    updatedAt: asString(raw.updatedAt, now)
  }
}

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/
function normalizeRamadanSeason(raw: Partial<RamadanSeason>): RamadanSeason | null {
  if (!raw || typeof raw.id !== 'string' || !/^\d{3,4}$/.test(raw.id)) return null
  if (typeof raw.start !== 'string' || !DATE_KEY_RE.test(raw.start)) return null
  const now = new Date().toISOString()
  const monthLength = raw.monthLength === 29 || raw.monthLength === 30 ? raw.monthLength : null
  return {
    id: raw.id,
    estimatedStart: typeof raw.estimatedStart === 'string' && DATE_KEY_RE.test(raw.estimatedStart) ? raw.estimatedStart : raw.start,
    start: raw.start,
    shift: Math.max(-2, Math.min(2, Math.trunc(Number(raw.shift) || 0))),
    manualStart: typeof raw.manualStart === 'string' && DATE_KEY_RE.test(raw.manualStart) ? raw.manualStart : null,
    monthLength,
    eidDate: typeof raw.eidDate === 'string' && DATE_KEY_RE.test(raw.eidDate) ? raw.eidDate : null,
    eidMark: raw.eidMark === 'today' || raw.eidMark === 'tomorrow' ? raw.eidMark : null,
    setupDone: raw.setupDone === true,
    summary: raw.summary && typeof raw.summary === 'object' ? raw.summary : null,
    createdAt: asString(raw.createdAt, now),
    updatedAt: asString(raw.updatedAt, now)
  }
}
function normalizeRamadanDay(raw: Partial<RamadanDay>): RamadanDay | null {
  if (!raw || typeof raw.date !== 'string' || !DATE_KEY_RE.test(raw.date)) return null
  const fast = raw.fast === 'fasting' || raw.fast === 'not' ? raw.fast : null
  const taraweeh = raw.taraweeh === 'none' || raw.taraweeh === 'some' || raw.taraweeh === '8' || raw.taraweeh === '20' || raw.taraweeh === 'masjid' ? raw.taraweeh : null
  return {
    date: raw.date,
    season: asString(raw.season),
    day: Math.max(0, Math.floor(Number(raw.day) || 0)),
    fast,
    sehriDone: Boolean(raw.sehriDone),
    iftarDone: Boolean(raw.iftarDone),
    taraweeh,
    quranPages: Math.max(0, Math.floor(Number(raw.quranPages) || 0)),
    juz: raw.juz == null ? null : Math.max(1, Math.min(30, Math.floor(Number(raw.juz) || 1))),
    sadaqah: Boolean(raw.sadaqah),
    sadaqahNote: asString(raw.sadaqahNote).slice(0, 200),
    eidFitrSadaqah: Boolean(raw.eidFitrSadaqah),
    updatedAt: asString(raw.updatedAt, new Date().toISOString())
  }
}
function normalizeRamadanNight(raw: Partial<RamadanNight>): RamadanNight | null {
  if (!raw || typeof raw.season !== 'string' || !raw.season) return null
  const night = Math.floor(Number(raw.night) || 0)
  if (night < 1 || night > 30) return null
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `${raw.season}-${night}`,
    season: raw.season,
    night,
    qiyam: Boolean(raw.qiyam),
    quran: Boolean(raw.quran),
    dua: Boolean(raw.dua),
    dhikr: Boolean(raw.dhikr),
    updatedAt: asString(raw.updatedAt, new Date().toISOString())
  }
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.round(n)))
}

async function writePayload(parsed: ParsedBackup, keepSnapshot: boolean): Promise<void> {
  const { data, exportedAt } = parsed
  const metaRows = data.meta.filter(
    (entry) =>
      entry.key !== 'settings' &&
      entry.key !== 'weeklyFocus' &&
      entry.key !== 'weeklyFocusSkipped' &&
      entry.key !== SNAPSHOT_KEY &&
      entry.key !== SNAPSHOT_AT_KEY
  )
  const skippedWeek = data.meta.find((entry) => entry.key === 'weeklyFocusSkipped')?.value
  const snapshot = keepSnapshot ? await db.meta.get(SNAPSHOT_KEY) : undefined
  const snapshotAt = keepSnapshot ? await db.meta.get(SNAPSHOT_AT_KEY) : undefined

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
      db.eveningReviews,
      db.moneyEntries,
      db.moneyCategories,
      db.moneyTemplates,
      db.ramadanSeasons,
      db.ramadanDays,
      db.ramadanNights,
      db.notes,
      db.weeklyReviews,
      db.guitarCourses,
      db.guitarGrades,
      db.guitarModules,
      db.guitarItems,
      db.practiceLogs
    ],
    async () => {
      await db.items.clear()
      await db.habitLogs.clear()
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
      await db.moneyEntries.clear()
      await db.moneyCategories.clear()
      await db.moneyTemplates.clear()
      await db.ramadanSeasons.clear()
      await db.ramadanDays.clear()
      await db.ramadanNights.clear()
      await db.notes.clear()
      await db.weeklyReviews.clear()
      await db.guitarCourses.clear()
      await db.guitarGrades.clear()
      await db.guitarModules.clear()
      await db.guitarItems.clear()
      await db.practiceLogs.clear()
      await db.meta.clear()

      await db.items.bulkAdd(data.items)
      if (data.habitLogs.length > 0) await db.habitLogs.bulkAdd(data.habitLogs)
      if (data.sessions.length > 0) await db.sessions.bulkAdd(data.sessions)
      if (data.namazLogs.length > 0) await db.namazLogs.bulkPut(data.namazLogs)
      if (data.accounts.length > 0) await db.accounts.bulkAdd(data.accounts)
      if (data.recurrences.length > 0) await db.recurrences.bulkAdd(data.recurrences)
      if (data.semesters.length > 0) await db.semesters.bulkAdd(data.semesters)
      if (data.subjects.length > 0) await db.subjects.bulkAdd(data.subjects)
      if (data.slots.length > 0) await db.slots.bulkAdd(data.slots)
      if (data.attendance.length > 0) await db.attendance.bulkAdd(data.attendance)
      if (data.assessments.length > 0) await db.assessments.bulkAdd(data.assessments)
      if (data.semesterResults.length > 0) await db.semesterResults.bulkAdd(data.semesterResults)
      if (data.syllabusUnits.length > 0) await db.syllabusUnits.bulkAdd(data.syllabusUnits)
      if (data.syllabusChapters.length > 0) await db.syllabusChapters.bulkAdd(data.syllabusChapters)
      if (data.exams.length > 0) await db.exams.bulkAdd(data.exams)
      if (data.subtasks.length > 0) await db.subtasks.bulkAdd(data.subtasks)
      if (data.tomorrowPlans.length > 0) await db.tomorrowPlans.bulkAdd(data.tomorrowPlans)
      if (data.dailyNotes.length > 0) await db.dailyNotes.bulkAdd(data.dailyNotes)
      if (data.eveningReviews.length > 0) await db.eveningReviews.bulkAdd(data.eveningReviews)
      if (data.moneyEntries.length > 0) await db.moneyEntries.bulkAdd(data.moneyEntries)
      if (data.moneyCategories.length > 0) await db.moneyCategories.bulkAdd(data.moneyCategories)
      if (data.moneyTemplates.length > 0) await db.moneyTemplates.bulkAdd(data.moneyTemplates)
      if (data.ramadanSeasons.length > 0) await db.ramadanSeasons.bulkAdd(data.ramadanSeasons)
      if (data.ramadanDays.length > 0) await db.ramadanDays.bulkAdd(data.ramadanDays)
      if (data.ramadanNights.length > 0) await db.ramadanNights.bulkAdd(data.ramadanNights)
      if (data.notes.length > 0) await db.notes.bulkAdd(data.notes)
      if (data.weeklyReviews.length > 0) await db.weeklyReviews.bulkPut(data.weeklyReviews)
      if (data.guitarCourses.length > 0) await db.guitarCourses.bulkAdd(data.guitarCourses)
      if (data.guitarGrades.length > 0) await db.guitarGrades.bulkAdd(data.guitarGrades)
      if (data.guitarModules.length > 0) await db.guitarModules.bulkAdd(data.guitarModules)
      if (data.guitarItems.length > 0) await db.guitarItems.bulkAdd(data.guitarItems)
      if (data.practiceLogs.length > 0) await db.practiceLogs.bulkAdd(data.practiceLogs)
      for (const row of metaRows) await db.meta.put(row)
      await db.meta.put({ key: 'settings', value: JSON.stringify(data.settings) })
      if (data.weeklyFocus?.projectId != null) {
        await db.meta.put({ key: 'weeklyFocus', value: JSON.stringify(data.weeklyFocus) })
      }
      if (typeof skippedWeek === 'string') {
        await db.meta.put({ key: 'weeklyFocusSkipped', value: skippedWeek })
      }
      if (snapshot) await db.meta.put(snapshot)
      if (snapshotAt) await db.meta.put(snapshotAt)
      await db.meta.put({ key: 'lastImportAt', value: new Date().toISOString() })
      await db.meta.put({ key: 'lastBackupAt', value: exportedAt })
      await db.meta.put({
        key: 'lastModifiedAt',
        value: parsed.lastModifiedAt ?? exportedAt
      })
    }
  )
}

export { SCHEMA_VERSION }
