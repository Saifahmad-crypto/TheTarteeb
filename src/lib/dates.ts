import i18n from '../i18n'
import { formatDate, plural } from './intl'

const DAY = 24 * 60 * 60 * 1000

/** Local YYYY-MM-DD (never UTC — a planner day is a local day). */
export function dateKey(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function todayKey(): string {
  return dateKey()
}

export function keyToDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1)
}

export function addDays(key: string, amount: number): string {
  const d = keyToDate(key)
  d.setDate(d.getDate() + amount)
  return dateKey(d)
}

/** Whole days from `from` to `to` (positive = future). */
export function dayDiff(from: string, to: string): number {
  return Math.round((keyToDate(to).getTime() - keyToDate(from).getTime()) / DAY)
}

export function lastNDays(n: number, end: string = todayKey()): string[] {
  return Array.from({ length: n }, (_, i) => addDays(end, i - (n - 1)))
}

export function deadlineLabel(due: string, today: string = todayKey()): string {
  const left = dayDiff(today, due)
  if (left === 0) return i18n.t('dates.today')
  if (left === 1) return i18n.t('dates.tomorrow')
  if (left > 1) return plural('dates.daysLeft', left)
  if (left === -1) return i18n.t('dates.missedYesterday')
  return plural('dates.daysLate', Math.abs(left))
}

export type Urgency = 'late' | 'soon' | 'week' | 'far'

export function deadlineUrgency(due: string, today: string = todayKey()): Urgency {
  const left = dayDiff(today, due)
  if (left <= 1) return 'late'
  if (left <= 7) return 'soon'
  if (left <= 14) return 'week'
  return 'far'
}

export function formatShort(key: string): string {
  return formatDate(new Date(`${key}T00:00:00Z`), { day: 'numeric', month: 'short', timeZone: 'UTC' })
}

export function formatHeaderDate(d: Date = new Date()): string {
  return formatDate(d, { weekday: 'short', day: 'numeric', month: 'short' })
}

export function dayHeading(key: string, today: string = todayKey()): string {
  if (key === today) return i18n.t('dates.today')
  if (key === addDays(today, -1)) return i18n.t('dates.yesterday')
  if (key === addDays(today, -2)) return i18n.t('dates.dayBeforeYesterday')
  return formatShort(key)
}

export function timeOf(iso: string): string {
  return formatDate(new Date(iso), { hour: '2-digit', minute: '2-digit' })
}

export function isoToDateKey(iso: string): string {
  return dateKey(new Date(iso))
}

export interface StreakInfo {
  streak: number
  tickedToday: boolean
}

/** A streak survives today until it is missed — count back from today (or yesterday). */
export function streakFrom(dates: Set<string>, today: string = todayKey()): StreakInfo {
  const tickedToday = dates.has(today)
  let cursor = tickedToday ? today : addDays(today, -1)
  let streak = 0
  while (dates.has(cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return { streak, tickedToday }
}

export function relativeBackupLabel(iso: string | null): string {
  if (!iso) return i18n.t('dates.backupNever')
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / DAY)
  if (days <= 0) return i18n.t('dates.backupToday')
  if (days === 1) return i18n.t('dates.backupYesterday')
  return plural('dates.backupDaysAgo', days)
}
