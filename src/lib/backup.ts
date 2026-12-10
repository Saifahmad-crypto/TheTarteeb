import { db } from '../db/db'
import type {
  Account,
  AccountStatus,
  HabitLog,
  Item,
  ItemKind,
  LearningStatus,
  Meta,
  NamazKey,
  NamazLog,
  NamazStatus,
  Session,
  Settings,
  WeeklyFocus
} from '../types'
import { todayKey } from '../lib/dates'
import { setMeta } from '../db/actions'
import { DEFAULT_SETTINGS, normalizeSettings } from '../lib/settings'
import { parseWeeklyFocus } from '../lib/weeklyFocus'

const SCHEMA_VERSION = 5
const KINDS: ItemKind[] = ['task', 'deadline', 'habit', 'lecture', 'project', 'learning']
const STATUSES: LearningStatus[] = ['queued', 'active', 'done']
const SESSION_TYPES: Session['type'][] = ['focus', 'break']
const NAMAZ_KEYS: NamazKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'tahajjud', 'duha', 'witr', 'quran']
const NAMAZ_STATUSES: NamazStatus[] = ['ontime', 'jamaat', 'qaza', 'done']
const ACCOUNT_STATUSES: AccountStatus[] = ['available', 'limit', 'resetting']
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
}

export interface BackupFile {
  app: 'tarteeb'
  schemaVersion: number
  exportedAt: string
  data: BackupData
}

export interface BackupCounts {
  items: number
  tasks: number
  habitLogs: number
  sessions: number
  namazLogs: number
  accounts: number
}

export interface BackupPreview extends BackupCounts {
  file: File
  fileName: string
  exportedAt: string
  schemaVersion: number
  legacy: boolean
}

interface ParsedBackup {
  data: BackupData
  counts: BackupCounts
  exportedAt: string
  schemaVersion: number
  legacy: boolean
}

function filterSnapshotMeta(rows: Meta[]): Meta[] {
  return rows.filter((entry) => entry.key !== SNAPSHOT_KEY && entry.key !== SNAPSHOT_AT_KEY)
}

async function collectData(): Promise<BackupData> {
  const [items, habitLogs, meta, sessions, namazLogs, accounts] = await Promise.all([
    db.items.toArray(),
    db.habitLogs.toArray(),
    db.meta.toArray(),
    db.sessions.toArray(),
    db.namazLogs.toArray(),
    db.accounts.toArray()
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
    accounts
  }
}

export async function exportBackup(): Promise<string> {
  const data = await collectData()
  const payload: BackupFile = {
    app: 'tarteeb',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const filename = `tarteeb-backup-${todayKey()}.json`
  link.href = url
  link.download = filename
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  await setMeta('lastBackupAt', new Date().toISOString())
  return filename
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function nullableIso(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

function normalizeItem(raw: Partial<Item>): Item | null {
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
    createdAt: asString(raw.createdAt, new Date().toISOString()),
    updatedAt: asString(raw.updatedAt, new Date().toISOString())
  }
}

function normalizeSession(raw: Partial<Session>, itemIds: Set<number>, projectIds: Set<number>): Session | null {
  if (!raw || typeof raw.startedAt !== 'string') return null
  const started = new Date(raw.startedAt)
  if (Number.isNaN(started.getTime())) return null
  const duration = Number(raw.durationMinutes)
  if (!Number.isFinite(duration) || duration < 0) return null
  const type = SESSION_TYPES.includes(raw.type as Session['type']) ? (raw.type as Session['type']) : 'focus'
  const linkedTaskId = raw.linkedTaskId == null ? null : Number(raw.linkedTaskId)
  const projectId = raw.projectId == null ? null : Number(raw.projectId)
  const id = raw.id == null ? undefined : Number(raw.id)
  return {
    ...(id != null && Number.isFinite(id) ? { id } : {}),
    category: asString(raw.category, 'Study').slice(0, 80) || 'Study',
    linkedTaskId: linkedTaskId != null && itemIds.has(linkedTaskId) ? linkedTaskId : null,
    projectId: projectId != null && projectIds.has(projectId) ? projectId : null,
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

function normalizePayload(raw: unknown, options?: { allowEmpty?: boolean }): ParsedBackup {
  if (!raw || typeof raw !== 'object') throw new Error('File khaali ya kharab hai.')
  const root = raw as Record<string, unknown>
  if (root.app !== 'tarteeb') throw new Error('Ye Tarteeb ka backup nahi lagta. File badal nahi.')

  const nested = root.data && typeof root.data === 'object' ? (root.data as Record<string, unknown>) : null
  const legacy = nested == null
  const schemaVersion = Number(nested ? root.schemaVersion ?? root.version : root.version ?? 1)
  if (!Number.isInteger(schemaVersion) || schemaVersion < 1 || schemaVersion > SCHEMA_VERSION) {
    throw new Error('Backup ka version samajh nahi aaya. File badal nahi.')
  }

  const source = (nested ?? root) as Partial<BackupData>
  if (!Array.isArray(source.items) || !Array.isArray(source.habitLogs)) {
    throw new Error('Backup adhura hai — items ya habit logs missing hain.')
  }

  const items = source.items
    .map((item) => normalizeItem(item as Partial<Item>))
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
    .map<HabitLog>((log) => ({ id: log.id, habitId: Number(log.habitId), date: log.date }))

  const sessions = (Array.isArray(source.sessions) ? source.sessions : [])
    .map((session) => normalizeSession(session as Partial<Session>, ids, projectIds))
    .filter((session): session is Session => session != null)

  // v1/v2 backups have no namaz/account data — normalize to empty arrays.
  const namazLogs = (Array.isArray(source.namazLogs) ? source.namazLogs : [])
    .map((log) => normalizeNamazLog(log as Partial<NamazLog>))
    .filter((log): log is NamazLog => log != null)

  const accounts = (Array.isArray(source.accounts) ? source.accounts : [])
    .map((account) => normalizeAccount(account as Partial<Account>))
    .filter((account): account is Account => account != null && Number.isFinite(account.id))

  // Guard: projects referenced by tasks may have been archived out of the file.
  for (const item of items) {
    if (item.projectId != null && !ids.has(item.projectId)) item.projectId = null
  }

  if (items.length === 0 && !options?.allowEmpty) {
    throw new Error('Backup me koi item nahi mila. File import nahi hui.')
  }

  const settings = source.settings == null ? DEFAULT_SETTINGS : normalizeSettings(source.settings)
  const metaArray = (Array.isArray(source.meta) ? source.meta : []).filter(
    (entry): entry is Meta => !!entry && typeof entry.key === 'string' && typeof entry.value === 'string'
  )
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
      accounts
    },
    counts: {
      items: items.length,
      tasks: items.filter((item) => item.kind === 'task').length,
      habitLogs: habitLogs.length,
      sessions: sessions.length,
      namazLogs: namazLogs.length,
      accounts: accounts.length
    },
    exportedAt,
    schemaVersion,
    legacy
  }
}

async function readFileJson(file: File): Promise<unknown> {
  let text: string
  try {
    text = await file.text()
  } catch {
    throw new Error('File padhi nahi ja saki. Dobara chunno.')
  }
  try {
    return JSON.parse(text)
  } catch {
    throw new Error('File JSON nahi hai. Sahi Tarteeb backup chunno.')
  }
}

export async function previewBackup(file: File): Promise<BackupPreview> {
  const parsed = normalizePayload(await readFileJson(file))
  return {
    file,
    fileName: file.name,
    exportedAt: parsed.exportedAt,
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
    data
  }
  await db.meta.put({ key: SNAPSHOT_KEY, value: JSON.stringify(snapshot) })
  await db.meta.put({ key: SNAPSHOT_AT_KEY, value: new Date().toISOString() })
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

  await db.transaction('rw', [db.items, db.habitLogs, db.meta, db.sessions, db.namazLogs, db.accounts], async () => {
    await db.items.clear()
    await db.habitLogs.clear()
    await db.sessions.clear()
    await db.namazLogs.clear()
    await db.accounts.clear()
    await db.meta.clear()

    await db.items.bulkAdd(data.items)
    if (data.habitLogs.length > 0) await db.habitLogs.bulkAdd(data.habitLogs)
    if (data.sessions.length > 0) await db.sessions.bulkAdd(data.sessions)
    if (data.namazLogs.length > 0) await db.namazLogs.bulkPut(data.namazLogs)
    if (data.accounts.length > 0) await db.accounts.bulkAdd(data.accounts)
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
  })
}

export async function importBackup(file: File): Promise<BackupCounts> {
  const parsed = normalizePayload(await readFileJson(file))
  await saveImportSnapshot()
  await writePayload(parsed, true)
  return parsed.counts
}

export async function hasImportSnapshot(): Promise<boolean> {
  return (await db.meta.get(SNAPSHOT_KEY)) != null
}

export async function undoImport(): Promise<BackupCounts> {
  const row = await db.meta.get(SNAPSHOT_KEY)
  if (!row) throw new Error('Undo snapshot nahi mila.')
  const raw = JSON.parse(row.value) as unknown
  const parsed = normalizePayload(raw, { allowEmpty: true })
  await writePayload(parsed, false)
  await db.meta.delete(SNAPSHOT_KEY)
  await db.meta.delete(SNAPSHOT_AT_KEY)
  return parsed.counts
}

export { SCHEMA_VERSION }
