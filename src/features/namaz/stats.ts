import type { NamazKey, NamazLog, PrayerKey } from '../../types'
import { addDays } from '../../lib/dates'
import { PRAYER_LABELS, PRAYERS } from './prayer'

export interface PrayerStat {
  key: PrayerKey
  label: string
  marked: number
  total: number
}

export interface NamazWeekStats {
  /** Any mark (on time / jamaat / qaza) out of the 35 weekly prayers. */
  marked: number
  total: number
  missed: number
  perPrayer: PrayerStat[]
  mostMissed: PrayerKey | null
  ontime: number
  jamaat: number
  qaza: number
  /** Consecutive days with all five prayers marked. */
  streak: number
}

export function isPrayerKey(key: NamazKey): key is PrayerKey {
  return (PRAYERS as NamazKey[]).includes(key)
}

export function prayerLogId(date: string, prayer: NamazKey): string {
  return `${date}:${prayer}`
}

export function markedPrayersForDay(logs: NamazLog[], date: string): Map<PrayerKey, NamazLog> {
  const map = new Map<PrayerKey, NamazLog>()
  for (const log of logs) {
    if (log.date === date && isPrayerKey(log.prayer)) map.set(log.prayer, log)
  }
  return map
}

export function isDayComplete(logs: NamazLog[], date: string): boolean {
  return PRAYERS.every((prayer) => logs.some((log) => log.date === date && log.prayer === prayer))
}

/** Consecutive complete days ending today (or yesterday when today is still open). */
export function namazStreak(logs: NamazLog[], today: string): number {
  const completeDays = new Set<string>()
  const byDay = new Map<string, Set<PrayerKey>>()
  for (const log of logs) {
    if (!isPrayerKey(log.prayer)) continue
    const set = byDay.get(log.date) ?? new Set<PrayerKey>()
    set.add(log.prayer)
    byDay.set(log.date, set)
    if (set.size === PRAYERS.length) completeDays.add(log.date)
  }

  let cursor = completeDays.has(today) ? today : addDays(today, -1)
  let streak = 0
  while (completeDays.has(cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

export function countQaza(logs: NamazLog[]): number {
  return logs.reduce((sum, log) => sum + (log.status === 'qaza' ? 1 : 0), 0)
}

export function namazWeekStats(logs: NamazLog[], days: string[], today: string): NamazWeekStats {
  const daySet = new Set(days)
  const prayerLogs = logs.filter((log) => daySet.has(log.date) && isPrayerKey(log.prayer))
  const marked = new Set(prayerLogs.map((log) => log.id)).size
  const total = days.length * PRAYERS.length

  const perPrayer = PRAYERS.map((key) => ({
    key,
    label: PRAYER_LABELS[key],
    marked: prayerLogs.filter((log) => log.prayer === key).length,
    total: days.length
  }))

  const mostMissed =
    perPrayer.length === 0 || perPrayer.every((stat) => stat.marked >= stat.total)
      ? null
      : perPrayer.reduce((worst, stat) => (stat.marked < worst.marked ? stat : worst)).key

  return {
    marked,
    total,
    missed: Math.max(0, total - marked),
    perPrayer,
    mostMissed,
    ontime: prayerLogs.filter((log) => log.status === 'ontime').length,
    jamaat: prayerLogs.filter((log) => log.status === 'jamaat').length,
    qaza: prayerLogs.filter((log) => log.status === 'qaza').length,
    streak: namazStreak(logs, today)
  }
}

/** Compact 0/1 grid used by the weekly summary section. */
export function completionByDay(logs: NamazLog[], days: string[]): Array<{ date: string; marked: number }> {
  return days.map((date) => ({
    date,
    marked: logs.filter((log) => log.date === date && isPrayerKey(log.prayer)).length
  }))
}
