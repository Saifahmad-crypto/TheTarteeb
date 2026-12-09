import { db } from '../db/db'
import type { HabitLog, Item, ItemKind, LearningStatus, Meta } from '../types'
import { todayKey } from '../lib/dates'
import { setMeta } from '../db/actions'

const KINDS: ItemKind[] = ['task', 'deadline', 'habit', 'lecture', 'project', 'learning']
const STATUSES: LearningStatus[] = ['queued', 'active', 'done']

export interface BackupFile {
  app: 'tarteeb'
  version: 1
  exportedAt: string
  items: Item[]
  habitLogs: HabitLog[]
  meta: Meta[]
}

export async function exportBackup(): Promise<string> {
  const [items, habitLogs, meta] = await Promise.all([
    db.items.toArray(),
    db.habitLogs.toArray(),
    db.meta.toArray()
  ])
  const payload: BackupFile = {
    app: 'tarteeb',
    version: 1,
    exportedAt: new Date().toISOString(),
    items,
    habitLogs,
    meta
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
    createdAt: asString(raw.createdAt, new Date().toISOString()),
    updatedAt: asString(raw.updatedAt, new Date().toISOString())
  }
}

export interface ImportResult {
  items: number
  habitLogs: number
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
  const habitLogs = parsed.habitLogs
    .filter(
      (log) =>
        log &&
        Number.isFinite(Number(log.habitId)) &&
        ids.has(Number(log.habitId)) &&
        typeof log.date === 'string'
    )
    .map<HabitLog>((log) => ({ id: log.id, habitId: Number(log.habitId), date: log.date }))

  // Guard: projects referenced by tasks may have been archived out of the file.
  for (const item of items) {
    if (item.projectId != null && !ids.has(item.projectId)) item.projectId = null
  }

  if (items.length === 0) throw new Error('Backup me koi item nahi mila.')

  await db.transaction('rw', db.items, db.habitLogs, db.meta, async () => {
    await db.items.clear()
    await db.habitLogs.clear()
    await db.items.bulkAdd(items)
    if (habitLogs.length > 0) await db.habitLogs.bulkAdd(habitLogs)
    await db.meta.put({ key: 'lastImportAt', value: new Date().toISOString() })
    await db.meta.put({ key: 'lastBackupAt', value: parsed.exportedAt ?? new Date().toISOString() })
  })

  return { items: items.length, habitLogs: habitLogs.length }
}
