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

const KINDS: ItemKind[] = ['task', 'deadline', 'habit', 'lecture', 'project', 'learning']
const STATUSES: LearningStatus[] = ['queued', 'active', 'done']
const SESSION_TYPES: Session['type'][] = ['focus', 'break']
const NAMAZ_KEYS: NamazKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'tahajjud', 'duha', 'witr', 'quran']
const NAMAZ_STATUSES: NamazStatus[] = ['ontime', 'jamaat', 'qaza', 'done']
const ACCOUNT_STATUSES: AccountStatus[] = ['available', 'limit', 'resetting']

export interface BackupFile {
  app: 'tarteeb'
  version: 3
  exportedAt: string
  items: Item[]
  habitLogs: HabitLog[]
  meta: Meta[]
  sessions: Session[]
  settings: Settings
  weeklyFocus: WeeklyFocus | null
  namazLogs: NamazLog[]
  accounts: Account[]
}

export async function exportBackup(): Promise<string> {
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

  const payload: BackupFile = {
    app: 'tarteeb',
    version: 3,
    exportedAt: new Date().toISOString(),
    items,
    habitLogs,
    meta,
    sessions,
    settings,
    weeklyFocus,
    namazLogs,
    accounts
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

export interface ImportResult {
  items: number
  habitLogs: number
  sessions: number
  namazLogs: number
  accounts: number
}

export async function importBackup(file: File): Promise<ImportResult> {
  let parsed: Partial<BackupFile>
  try {
    parsed = JSON.parse(await file.text()) as Partial<BackupFile>
  } catch {
    throw new Error('File JSON nahi hai. Sahi backup file chunno.')
  }
  if (parsed?.app !== 'tarteeb' || !Array.isArray(parsed.items) || !Array.isArray(parsed.habitLogs)) {
    throw new Error('Ye Tarteeb ka backup nahi lagta.')
  }

  const items = parsed.items
    .map((item) => normalizeItem(item))
    .filter((item): item is Item => item != null && Number.isFinite(item.id))

  const ids = new Set(items.map((item) => item.id))
  const projectIds = new Set(items.filter((item) => item.kind === 'project').map((item) => item.id))
  const habitLogs = parsed.habitLogs
    .filter(
      (log) =>
        log &&
        Number.isFinite(Number(log.habitId)) &&
        ids.has(Number(log.habitId)) &&
        typeof log.date === 'string'
    )
    .map<HabitLog>((log) => ({ id: log.id, habitId: Number(log.habitId), date: log.date }))

  const sessions = (Array.isArray(parsed.sessions) ? parsed.sessions : [])
    .map((session) => normalizeSession(session, ids, projectIds))
    .filter((session): session is Session => session != null)

  // v1/v2 backups have no namaz/account data — normalize to empty arrays.
  const namazLogs = (Array.isArray(parsed.namazLogs) ? parsed.namazLogs : [])
    .map((log) => normalizeNamazLog(log))
    .filter((log): log is NamazLog => log != null)

  const accounts = (Array.isArray(parsed.accounts) ? parsed.accounts : [])
    .map((account) => normalizeAccount(account))
    .filter((account): account is Account => account != null && Number.isFinite(account.id))

  // Guard: projects referenced by tasks may have been archived out of the file.
  for (const item of items) {
    if (item.projectId != null && !ids.has(item.projectId)) item.projectId = null
  }

  if (items.length === 0) throw new Error('Backup me koi item nahi mila.')

  const settings = parsed.settings == null ? DEFAULT_SETTINGS : normalizeSettings(parsed.settings)
  const metaArray = (Array.isArray(parsed.meta) ? parsed.meta : []).filter(
    (entry): entry is Meta => !!entry && typeof entry.key === 'string' && typeof entry.value === 'string'
  )
  const weeklyFocus =
    parsed.weeklyFocus == null
      ? parseWeeklyFocus(metaArray.find((entry) => entry.key === 'weeklyFocus')?.value ?? null)
      : parseWeeklyFocus(JSON.stringify(parsed.weeklyFocus))
  if (weeklyFocus?.projectId != null && !projectIds.has(weeklyFocus.projectId)) {
    weeklyFocus.projectId = null
  }

  const metaRows = metaArray.filter(
    (entry) =>
      entry &&
      typeof entry.key === 'string' &&
      entry.key !== 'settings' &&
      entry.key !== 'weeklyFocus' &&
      entry.key !== 'weeklyFocusSkipped'
  )
  const skippedWeek = metaArray.find((entry) => entry.key === 'weeklyFocusSkipped')?.value

  await db.transaction('rw', [db.items, db.habitLogs, db.meta, db.sessions, db.namazLogs, db.accounts], async () => {
    await db.items.clear()
    await db.habitLogs.clear()
    await db.sessions.clear()
    await db.namazLogs.clear()
    await db.accounts.clear()
    await db.items.bulkAdd(items)
    if (habitLogs.length > 0) await db.habitLogs.bulkAdd(habitLogs)
    if (sessions.length > 0) await db.sessions.bulkAdd(sessions)
    if (namazLogs.length > 0) await db.namazLogs.bulkPut(namazLogs)
    if (accounts.length > 0) await db.accounts.bulkAdd(accounts)
    for (const row of metaRows) await db.meta.put(row)
    await db.meta.put({ key: 'settings', value: JSON.stringify(settings) })
    if (weeklyFocus?.projectId != null) {
      await db.meta.put({ key: 'weeklyFocus', value: JSON.stringify(weeklyFocus) })
    }
    if (typeof skippedWeek === 'string') {
      await db.meta.put({ key: 'weeklyFocusSkipped', value: skippedWeek })
    }
    await db.meta.put({ key: 'lastImportAt', value: new Date().toISOString() })
    await db.meta.put({ key: 'lastBackupAt', value: parsed.exportedAt ?? new Date().toISOString() })
  })

  return {
    items: items.length,
    habitLogs: habitLogs.length,
    sessions: sessions.length,
    namazLogs: namazLogs.length,
    accounts: accounts.length
  }
}
