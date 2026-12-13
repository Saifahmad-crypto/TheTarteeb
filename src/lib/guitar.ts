import type {
  GuitarGrade,
  GuitarItem,
  GuitarItemStatus,
  GuitarItemType,
  GuitarModule,
  PracticeLog,
  Session
} from '../types'
import { startOfWeek } from './stats'

/**
 * Guitar tracker maths: progress weights, tree flattening for the
 * "I am here" catch-up, bulk-paste parsing, and minutes roll-ups from
 * linked Pomodoro sessions plus manual practice logs. Pure functions.
 */

export const STATUS_WEIGHT: Record<GuitarItemStatus, number> = {
  notStarted: 0,
  watched: 0.25,
  practising: 0.5,
  comfortable: 1
}

export const STATUS_ORDER: GuitarItemStatus[] = ['notStarted', 'watched', 'practising', 'comfortable']

export function nextStatus(status: GuitarItemStatus): GuitarItemStatus {
  const i = STATUS_ORDER.indexOf(status)
  return STATUS_ORDER[Math.min(i + 1, STATUS_ORDER.length - 1)]
}

export interface ProgressSummary {
  earned: number
  total: number
  percent: number
}

export function progressOf(items: readonly GuitarItem[]): ProgressSummary {
  const total = items.length
  const earned = items.reduce((sum, item) => sum + STATUS_WEIGHT[item.status], 0)
  return {
    earned,
    total,
    percent: total === 0 ? 0 : Math.round((earned / total) * 100)
  }
}

/** Tree order: grade order (null grade first), then module order, then item order. */
export function flattenCourseItems(
  grades: readonly GuitarGrade[],
  modules: readonly GuitarModule[],
  items: readonly GuitarItem[]
): GuitarItem[] {
  const gradeOrder = new Map(grades.map((g) => [g.id, g.order]))
  const moduleById = new Map(modules.map((m) => [m.id, m]))
  const key = (item: GuitarItem): [number, number, number] => [
    item.gradeId == null ? -1 : (gradeOrder.get(item.gradeId) ?? 999),
    item.moduleId != null ? (moduleById.get(item.moduleId)?.order ?? 999) : 999,
    item.order
  ]
  return [...items].sort((a, b) => {
    const ka = key(a)
    const kb = key(b)
    return ka[0] - kb[0] || ka[1] - kb[1] || ka[2] - kb[2]
  })
}

/** Items before `targetId` in tree order that are not yet Comfortable. */
export function catchUpIds(orderedItems: readonly GuitarItem[], targetId: number): number[] {
  const at = orderedItems.findIndex((i) => i.id === targetId)
  if (at < 0) return []
  return orderedItems
    .slice(0, at)
    .filter((i) => i.status !== 'comfortable' && i.id != null)
    .map((i) => i.id!)
}

/** A module can complete cleanly only when every item is Comfortable and every checklist row is ticked. */
export function moduleReadyToComplete(module: GuitarModule, items: readonly GuitarItem[]): boolean {
  const mine = items.filter((i) => i.moduleId === module.id)
  return (
    mine.every((i) => i.status === 'comfortable') &&
    module.checklist.every((row) => row.done)
  )
}

export type ModuleDisplayStatus = 'notStarted' | 'inProgress' | 'done'

export function moduleDisplayStatus(
  module: GuitarModule,
  items: readonly GuitarItem[]
): ModuleDisplayStatus {
  if (module.done) return 'done'
  const mine = items.filter((i) => i.moduleId === module.id)
  const started =
    mine.some((i) => i.status !== 'notStarted') || module.checklist.some((r) => r.done)
  return started ? 'inProgress' : 'notStarted'
}

export function validGuitarUrl(url: string): boolean {
  const trimmed = url.trim()
  if (!trimmed) return false
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export interface ParsedBulkItem {
  title: string
  type: GuitarItemType
}

export interface ParsedBulkModule {
  /** Empty for items pasted before the first heading (attach to the chosen module). */
  title: string
  items: ParsedBulkItem[]
}

export interface BulkParseResult {
  modules: ParsedBulkModule[]
  totalLines: number
  skippedBlank: number
  duplicatesSkipped: number
  truncatedLines: boolean
}

const BULK_MAX_LINES = 500
const BULK_TITLE_MAX = 200

/**
 * Bulk paste parser, syllabus style: "# " starts a module, "* " a Song,
 * "~ " a Practice routine, anything else a Lesson. Blank lines are
 * skipped, duplicates within a module collapse, input is capped at 500
 * lines and titles at 200 characters.
 */
export function parseBulkPaste(text: string): BulkParseResult {
  const rawLines = text.split(/\r?\n/)
  const truncatedLines = rawLines.length > BULK_MAX_LINES
  const lines = truncatedLines ? rawLines.slice(0, BULK_MAX_LINES) : rawLines
  const modules: ParsedBulkModule[] = []
  const seenByModule = new Map<number, Set<string>>()
  let skippedBlank = 0
  let duplicatesSkipped = 0

  function currentModule(): ParsedBulkModule {
    if (modules.length === 0) {
      modules.push({ title: '', items: [] })
      seenByModule.set(0, new Set())
    }
    return modules[modules.length - 1]
  }

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) {
      skippedBlank += 1
      continue
    }
    if (line.startsWith('# ')) {
      const title = line.slice(2).trim().slice(0, BULK_TITLE_MAX)
      modules.push({ title, items: [] })
      seenByModule.set(modules.length - 1, new Set())
      continue
    }
    let type: GuitarItemType = 'lesson'
    let title = line
    if (line.startsWith('* ')) {
      type = 'song'
      title = line.slice(2).trim()
    } else if (line.startsWith('~ ')) {
      type = 'practice'
      title = line.slice(2).trim()
    }
    if (!title) {
      skippedBlank += 1
      continue
    }
    title = title.slice(0, BULK_TITLE_MAX)
    const module = currentModule()
    const index = modules.length - 1
    const seen = seenByModule.get(index) ?? new Set<string>()
    const key = `${type}:${title.toLowerCase()}`
    if (seen.has(key)) {
      duplicatesSkipped += 1
      continue
    }
    seen.add(key)
    seenByModule.set(index, seen)
    module.items.push({ title, type })
  }

  return { modules, totalLines: lines.length, skippedBlank, duplicatesSkipped, truncatedLines }
}

/** Minutes from linked completed focus sessions plus manual logs for a set of item ids. */
export function minutesForItems(
  itemIds: ReadonlySet<number>,
  sessions: readonly Session[],
  logs: readonly PracticeLog[]
): number {
  let total = 0
  for (const session of sessions) {
    if (
      session.type === 'focus' &&
      session.completed &&
      session.guitarItemId != null &&
      itemIds.has(session.guitarItemId)
    ) {
      total += Math.max(0, session.durationMinutes)
    }
  }
  for (const log of logs) {
    if (log.itemId != null && itemIds.has(log.itemId)) total += Math.max(0, log.minutes)
  }
  return total
}

export function minutesForItem(
  itemId: number,
  sessions: readonly Session[],
  logs: readonly PracticeLog[]
): number {
  return minutesForItems(new Set([itemId]), sessions, logs)
}

export function minutesForModule(
  module: GuitarModule,
  items: readonly GuitarItem[],
  sessions: readonly Session[],
  logs: readonly PracticeLog[]
): number {
  const ids = new Set(items.filter((i) => i.moduleId === module.id).map((i) => i.id!))
  let total = minutesForItems(ids, sessions, logs)
  for (const log of logs) {
    if (log.moduleId === module.id && (log.itemId == null || !ids.has(log.itemId))) {
      total += Math.max(0, log.minutes)
    }
  }
  return total
}

export function minutesForGrade(
  gradeId: number | null,
  items: readonly GuitarItem[],
  sessions: readonly Session[],
  logs: readonly PracticeLog[]
): number {
  const ids = new Set(
    items.filter((i) => i.gradeId === gradeId).map((i) => i.id!)
  )
  return minutesForItems(ids, sessions, logs)
}

export interface WeekMinutes {
  weekStart: string
  minutes: number
}

/** Total practice minutes (sessions + logs) bucketed into the last `weeks` week starts ending with today's week. */
export function minutesByWeek(
  sessions: readonly Session[],
  logs: readonly PracticeLog[],
  today: string,
  weekStartsOn: number,
  weeks = 8
): WeekMinutes[] {
  const currentStart = startOfWeek(today, weekStartsOn)
  const starts: string[] = []
  let cursor = currentStart
  for (let i = 0; i < weeks; i++) {
    starts.unshift(cursor)
    const d = new Date(`${cursor}T12:00:00`)
    d.setDate(d.getDate() - 7)
    cursor = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
  const totals = new Map(starts.map((s) => [s, 0]))
  const add = (dateKey: string, minutes: number) => {
    const ws = startOfWeek(dateKey, weekStartsOn)
    if (totals.has(ws)) totals.set(ws, (totals.get(ws) ?? 0) + Math.max(0, minutes))
  }
  for (const session of sessions) {
    if (session.type === 'focus' && session.completed && session.guitarItemId != null) {
      add(session.startedAt.slice(0, 10), session.durationMinutes)
    }
  }
  for (const log of logs) add(log.date, log.minutes)
  return starts.map((weekStart) => ({ weekStart, minutes: totals.get(weekStart) ?? 0 }))
}

/** Practice days (distinct dates with any logged or session minutes) in the last 28 days ending today. */
export function practiceDaysLast28(
  sessions: readonly Session[],
  logs: readonly PracticeLog[],
  today: string
): number {
  const days = new Set<string>()
  for (const session of sessions) {
    if (session.type === 'focus' && session.completed && session.guitarItemId != null) {
      days.add(session.startedAt.slice(0, 10))
    }
  }
  for (const log of logs) days.add(log.date)
  const start = new Date(`${today}T12:00:00`)
  start.setDate(start.getDate() - 27)
  const startKey = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`
  return [...days].filter((d) => d >= startKey && d <= today).length
}

export interface MetricPoint {
  date: string
  value: number
  unit: string
  bpm: number | null
}

/** One metric label's history, oldest first. Labels match case-insensitively. */
export function metricHistory(logs: readonly PracticeLog[], label: string): MetricPoint[] {
  const wanted = label.trim().toLowerCase()
  if (!wanted) return []
  return logs
    .filter((log) => log.metricLabel.trim().toLowerCase() === wanted && log.metricValue != null)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    .map((log) => ({ date: log.date, value: log.metricValue!, unit: log.metricUnit, bpm: log.bpm }))
}

/** Distinct metric labels ever used, most recent first, for quick-pick chips. */
export function metricLabels(logs: readonly PracticeLog[]): string[] {
  const seen = new Map<string, string>()
  const sorted = [...logs].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  for (const log of sorted) {
    const label = log.metricLabel.trim()
    if (label && !seen.has(label.toLowerCase())) seen.set(label.toLowerCase(), label)
  }
  return [...seen.values()]
}
