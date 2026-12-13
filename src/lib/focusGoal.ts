import type { FocusGoalEntry, FocusGoalSettings } from '../types'

/**
 * Daily focus goal history. Every change is recorded with the local date it
 * takes effect (`from`), so past days are always judged against the goal
 * that was in force then. All functions are pure and timezone-safe: they
 * work on YYYY-MM-DD keys and compute weekdays from a local-noon anchor.
 */

export function weekdayOf(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1, 12).getDay()
}

/** The goal entry in effect on `dateKey`, or null if none ever applied. */
export function goalEntryForDate(
  history: readonly FocusGoalEntry[],
  dateKey: string
): FocusGoalEntry | null {
  let best: FocusGoalEntry | null = null
  for (const entry of history) {
    if (entry.from <= dateKey && (!best || entry.from >= best.from)) best = entry
  }
  return best
}

/** Goal minutes for a day, or null when no goal applies that day. */
export function goalMinutesForDate(
  history: readonly FocusGoalEntry[],
  dateKey: string
): number | null {
  const entry = goalEntryForDate(history, dateKey)
  if (!entry || !entry.enabled) return null
  return entry.weekdays.includes(weekdayOf(dateKey)) ? entry.minutes : null
}

export function isGoalMet(
  history: readonly FocusGoalEntry[],
  dateKey: string,
  minutesThatDay: number
): boolean {
  const goal = goalMinutesForDate(history, dateKey)
  return goal !== null && minutesThatDay >= goal
}

/** Count days in `days` whose goal was met, using each day's own goal. */
export function goalMetDays(
  history: readonly FocusGoalEntry[],
  days: readonly { date: string; minutes: number }[]
): number {
  return days.filter((day) => isGoalMet(history, day.date, day.minutes)).length
}

/**
 * Records a goal change effective `todayKey`. A second change on the same
 * day replaces that day's entry rather than stacking duplicates.
 */
export function appendGoalChange(
  history: readonly FocusGoalEntry[],
  next: FocusGoalSettings,
  todayKey: string
): FocusGoalEntry[] {
  const entry: FocusGoalEntry = {
    from: todayKey,
    minutes: next.minutes,
    weekdays: [...next.weekdays].sort((a, b) => a - b),
    enabled: next.enabled
  }
  const kept = history.filter((existing) => existing.from !== todayKey)
  return [...kept, entry].sort((a, b) => a.from.localeCompare(b.from))
}
