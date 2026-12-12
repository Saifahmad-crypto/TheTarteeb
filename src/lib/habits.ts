/** Pure habit schedule + streak maths. */

import type { Item } from '../types'
import { addDays, keyToDate } from './dates'

export type HabitScheduleType = 'daily' | 'weekly' | 'weekdays'

export function habitSchedule(item: Pick<Item, 'habitScheduleType'>): HabitScheduleType {
  return item.habitScheduleType === 'weekly' || item.habitScheduleType === 'weekdays'
    ? item.habitScheduleType
    : 'daily'
}

export interface HabitLogLike {
  date: string
  status?: 'done' | 'skipped'
}

function weekdayOf(key: string): number {
  return keyToDate(key).getDay()
}

/** Is this date a scheduled day for the habit? */
export function isScheduledDay(
  item: Pick<Item, 'habitScheduleType' | 'habitWeekdays'>,
  date: string
): boolean {
  const type = habitSchedule(item)
  if (type === 'daily') return true
  if (type === 'weekdays') {
    const days = item.habitWeekdays && item.habitWeekdays.length > 0 ? item.habitWeekdays : [0, 1, 2, 3, 4, 5, 6]
    return days.includes(weekdayOf(date))
  }
  // weekly: every day counts toward the target.
  return true
}

function weekStartOf(key: string, weekStartsOn: number): string {
  const d = keyToDate(key)
  const offset = (d.getDay() - weekStartsOn + 7) % 7
  return addDays(key, -offset)
}

function logsByDate(logs: HabitLogLike[]): Map<string, 'done' | 'skipped'> {
  const map = new Map<string, 'done' | 'skipped'>()
  for (const log of logs) map.set(log.date, log.status === 'skipped' ? 'skipped' : 'done')
  return map
}

export interface HabitStreakResult {
  current: number
  longest: number
  /** 0-100 over the last `windowDays` scheduled days (skips excluded). */
  completion30: number
  /** Ticks this week (weekly habits). */
  thisWeek: number
}

/**
 * Streaks per schedule type:
 * - daily/weekdays: consecutive scheduled days ticked or skipped.
 * - weekly: consecutive weeks meeting the target.
 */
export function habitStreaks(
  item: Pick<Item, 'habitScheduleType' | 'habitWeekdays' | 'habitTargetPerWeek' | 'pausedUntil' | 'createdAt'>,
  logs: HabitLogLike[],
  options: { today: string; weekStartsOn: number; windowDays?: number }
): HabitStreakResult {
  const { today, weekStartsOn } = options
  const windowDays = options.windowDays ?? 30
  const byDate = logsByDate(logs)
  const type = habitSchedule(item)
  const target = Math.max(1, Math.min(7, item.habitTargetPerWeek ?? 3))
  const pausedUntil = item.pausedUntil ?? null
  const isPausedDay = (date: string) => pausedUntil != null && date <= pausedUntil

  if (type === 'weekly') {
    // Count done logs per week.
    const start = weekStartOf(today, weekStartsOn)
    const counts = new Map<string, number>()
    for (const log of logs) {
      if (log.status === 'skipped') continue
      const week = weekStartOf(log.date, weekStartsOn)
      counts.set(week, (counts.get(week) ?? 0) + 1)
    }
    const thisWeek = counts.get(start) ?? 0

    // Current streak: weeks ending this week (this week only counts once met
    // OR while it is still in progress and already met).
    let current = 0
    let cursor = start
    for (let i = 0; i < 52; i += 1) {
      const met = (counts.get(cursor) ?? 0) >= target
      if (met) current += 1
      else if (i === 0) {
        // Current week not yet met: streak continues from previous week.
      } else break
      cursor = addDays(cursor, -7)
      if (i === 0 && !met) {
        // keep walking back: cursor already moved
      }
    }
    // Recompute cleanly:
    current = 0
    cursor = start
    if ((counts.get(cursor) ?? 0) < target) cursor = addDays(cursor, -7)
    for (let i = 0; i < 52; i += 1) {
      if ((counts.get(cursor) ?? 0) >= target) current += 1
      else break
      cursor = addDays(cursor, -7)
    }

    let longest = 0
    const weeks = [...counts.keys()].sort()
    let run = 0
    let prev: string | null = null
    for (const week of weeks) {
      const met = (counts.get(week) ?? 0) >= target
      if (met) {
        run = prev != null && addDays(prev, 7) === week ? run + 1 : 1
        longest = Math.max(longest, run)
      } else {
        run = 0
      }
      prev = week
    }

    const windowStart = addDays(today, -(windowDays - 1))
    let scheduled = 0
    let doneDays = 0
    for (let i = 0; i < windowDays; i += 1) {
      const day = addDays(windowStart, i)
      if (isPausedDay(day)) continue
      if (byDate.get(day) === 'skipped') continue
      scheduled += 1
      if (byDate.get(day) === 'done') doneDays += 1
    }
    const completion30 = scheduled === 0 ? 0 : Math.round((doneDays / scheduled) * 100)

    return { current, longest, completion30, thisWeek }
  }

  // daily / weekdays: iterate scheduled days backwards from today.
  const scheduledDay = (date: string) => isScheduledDay(item, date) && !isPausedDay(date)

  const countsForDay = (date: string): boolean => {
    const status = byDate.get(date)
    return status === 'done' || status === 'skipped'
  }

  let current = 0
  let cursor = today
  let pendingTodaySkipped = false
  for (let i = 0; i < 366; i += 1) {
    if (countsForDay(cursor)) {
      current += 1
      cursor = addDays(cursor, -1)
      continue
    }
    if (!scheduledDay(cursor)) {
      cursor = addDays(cursor, -1)
      continue
    }
    // Scheduled, unticked, not paused. Today may still be in progress.
    if (cursor === today && !pendingTodaySkipped) {
      pendingTodaySkipped = true
      cursor = addDays(cursor, -1)
      continue
    }
    break
  }

  // Longest over the full log range.
  let longest = 0
  {
    let run = 0
    let day = item.createdAt?.slice(0, 10) ?? today
    const end = today
    for (let guard = 0; guard < 3660 && day <= end; guard += 1) {
      if (scheduledDay(day)) {
        if (countsForDay(day)) {
          run += 1
          longest = Math.max(longest, run)
        } else {
          run = 0
        }
      }
      day = addDays(day, 1)
    }
  }

  const windowStart = addDays(today, -(windowDays - 1))
  let scheduled = 0
  let doneDays = 0
  for (let i = 0; i < windowDays; i += 1) {
    const day = addDays(windowStart, i)
    if (!scheduledDay(day)) continue
    if (byDate.get(day) === 'skipped') continue
    scheduled += 1
    if (byDate.get(day) === 'done') doneDays += 1
  }
  const completion30 = scheduled === 0 ? 0 : Math.round((doneDays / scheduled) * 100)

  // thisWeek for daily/weekdays: done+skipped ticks this week.
  const ws = weekStartOf(today, weekStartsOn)
  let thisWeek = 0
  for (let i = 0; i < 7; i += 1) {
    if (byDate.get(addDays(ws, i)) === 'done') thisWeek += 1
  }

  return { current, longest, completion30, thisWeek }
}

/** Legacy-compatible daily streak (used by migration test): consecutive ticked days. */
export function legacyDailyStreak(dates: Set<string>, today: string): number {
  let streak = 0
  let cursor = today
  if (!dates.has(cursor)) cursor = addDays(cursor, -1)
  for (let i = 0; i < 366; i += 1) {
    if (dates.has(cursor)) streak += 1
    else break
    cursor = addDays(cursor, -1)
  }
  return streak
}
