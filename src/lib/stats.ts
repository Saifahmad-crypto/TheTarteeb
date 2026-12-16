import type { Item, Session } from '../types'
import { addDays, dayDiff, isoToDateKey, keyToDate, streakFrom } from './dates'
import { INTL_LOCALE, plural } from './intl'
import i18n from '../i18n'

export interface WeekRange {
  start: string
  end: string
  days: string[]
}

export interface CategoryTotal {
  category: string
  minutes: number
  percent: number
}

export interface StuckProject {
  id: number
  title: string
  /** Days since the last completed task / focus session (or creation). */
  days: number
  lastActivity: string
}

export interface FocusSplit {
  focus: number
  other: number
}

export function startOfWeek(date: string, weekStartsOn = 1): string {
  const day = keyToDate(date).getDay()
  const offset = (day - weekStartsOn + 7) % 7
  return addDays(date, -offset)
}

export function weekRangeFor(date: string, weekStartsOn = 1): WeekRange {
  const start = startOfWeek(date, weekStartsOn)
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index))
  return { start, end: days[6], days }
}

export function shiftWeek(date: string, weeks: number, weekStartsOn = 1): string {
  return addDays(startOfWeek(date, weekStartsOn), weeks * 7)
}

export function isFocusSession(session: Session): boolean {
  return session.type === 'focus'
}

export function totalFocusMinutes(sessions: Session[]): number {
  return sessions.reduce(
    (sum, session) => sum + (isFocusSession(session) ? Math.max(0, session.durationMinutes) : 0),
    0
  )
}

export function sessionsOnDays(sessions: Session[], days: string[]): Session[] {
  const set = new Set(days)
  return sessions.filter((session) => set.has(isoToDateKey(session.startedAt)))
}

export function focusSessionsOnDays(sessions: Session[], days: string[]): Session[] {
  return sessionsOnDays(sessions, days).filter(isFocusSession)
}

export function minutesByDay(sessions: Session[], days: string[]): number[] {
  const map = new Map(days.map((day) => [day, 0]))
  for (const session of sessions) {
    if (!isFocusSession(session)) continue
    const key = isoToDateKey(session.startedAt)
    if (!map.has(key)) continue
    map.set(key, (map.get(key) ?? 0) + Math.max(0, session.durationMinutes))
  }
  return days.map((day) => map.get(day) ?? 0)
}

/** Index of the highest day, or null when the week has no focus time. */
export function bestDayIndex(minutes: number[]): number | null {
  let best: number | null = null
  for (let index = 0; index < minutes.length; index += 1) {
    if (minutes[index] <= 0) continue
    if (best == null || minutes[index] > minutes[best]) best = index
  }
  return best
}

export function categoryTotals(sessions: Session[], categories: string[]): CategoryTotal[] {
  const focus = sessions.filter(isFocusSession)
  const total = totalFocusMinutes(focus)
  const map = new Map<string, number>()
  for (const category of categories) map.set(category, 0)
  for (const session of focus) {
    const category = session.category.trim() || 'Other'
    map.set(category, (map.get(category) ?? 0) + Math.max(0, session.durationMinutes))
  }
  return [...map.entries()].map(([category, minutes]) => ({
    category,
    minutes,
    percent: total > 0 ? Math.round((minutes / total) * 100) : 0
  }))
}

export interface Comparison {
  current: number
  previous: number
  delta: number
}

export function compareFocus(sessions: Session[], days: string[], previousDays: string[]): Comparison {
  const current = totalFocusMinutes(focusSessionsOnDays(sessions, days))
  const previous = totalFocusMinutes(focusSessionsOnDays(sessions, previousDays))
  return { current, previous, delta: current - previous }
}

export function habitStreak(dates: Set<string>, today: string): number {
  return streakFrom(dates, today).streak
}

export function habitWeekCompletion(
  dates: Set<string>,
  days: string[]
): { ticked: number; total: number; percent: number } {
  const ticked = days.filter((day) => dates.has(day)).length
  const total = days.length
  return { ticked, total, percent: total > 0 ? Math.round((ticked / total) * 100) : 0 }
}

/**
 * A project is stuck when it has no completed task and no focus session in
 * the last `windowDays` days (counting from `today`).
 */
export function stuckProjects(
  projects: Item[],
  tasks: Item[],
  sessions: Session[],
  today: string,
  windowDays = 7
): StuckProject[] {
  const windowStart = addDays(today, -(windowDays - 1))
  const result: StuckProject[] = []

  for (const project of projects) {
    if (project.kind !== 'project' || project.done) continue

    const taskDates = tasks
      .filter((task) => task.projectId === project.id && task.done && task.completedAt)
      .map((task) => isoToDateKey(task.completedAt as string))
    const sessionDates = sessions
      .filter((session) => session.projectId === project.id && isFocusSession(session))
      .map((session) => isoToDateKey(session.startedAt))

    const activity = [...taskDates, ...sessionDates].sort()
    const hadRecent = activity.some((day) => day >= windowStart && day <= today)
    if (hadRecent) continue

    const lastActivity = activity.length > 0 ? activity[activity.length - 1] : isoToDateKey(project.createdAt)
    const days = Math.max(0, dayDiff(lastActivity, today))
    if (days < windowDays) continue

    result.push({ id: project.id, title: project.title, days, lastActivity })
  }

  return result.sort((a, b) => b.days - a.days)
}

export function focusProjectSplit(focusSessions: Session[], projectId: number | null): FocusSplit {
  const total = totalFocusMinutes(focusSessions)
  if (projectId == null) return { focus: 0, other: total }
  const focus = focusSessions.reduce(
    (sum, session) =>
      session.projectId === projectId ? sum + Math.max(0, session.durationMinutes) : sum,
    0
  )
  return { focus, other: Math.max(0, total - focus) }
}

export function formatMinutes(total: number): string {
  const minutes = Math.max(0, Math.round(total))
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  // "0m" reads as the word "Om" in the display font; spell zero out.
  if (minutes === 0) return i18n.t('common.minutesZero')
  if (hours === 0) return i18n.t('common.minutesShort', { count: rest })
  if (rest === 0) return i18n.t('common.hoursShort', { count: hours })
  return i18n.t('common.hoursMinutesShort', { hours, minutes: rest })
}

export function formatDelta(delta: number): string {
  if (delta === 0) return formatMinutes(0)
  return `${delta > 0 ? '+' : '-'}${formatMinutes(Math.abs(delta))}`
}

export function weekdayShort(key: string): string {
  return new Intl.DateTimeFormat(INTL_LOCALE, { weekday: 'short' }).format(keyToDate(key))
}

export function weekdayLong(key: string): string {
  return new Intl.DateTimeFormat(INTL_LOCALE, { weekday: 'long' }).format(keyToDate(key))
}

export function formatRange(start: string, end: string): string {
  const format = (key: string) =>
    new Intl.DateTimeFormat(INTL_LOCALE, { day: 'numeric', month: 'short' }).format(keyToDate(key))
  return `${format(start)} – ${format(end)}`
}

export interface SummaryInput {
  focusMinutes: number
  doneCount: number
  categories: CategoryTotal[]
  bestDayLabel: string | null
  focusProjectTitle: string | null
  focusProjectMinutes: number
  stuck: StuckProject[]
  /** Only passed when the user enabled namaz in the summary. */
  namaz?: { marked: number; total: number; streak: number }
  /** Days in this week the daily focus goal was met (goal days only). */
  goalMetDays?: number
  /** Guitar-category focus minutes this week. */
  guitarMinutes?: number
}

/** Plain rules-based summary — no AI, no network. Templates come from i18n. */
export function buildWeekSummary(input: SummaryInput): string {
  if (input.focusMinutes === 0 && input.doneCount === 0 && (input.namaz?.marked ?? 0) === 0) {
    return i18n.t('summary.empty')
  }

  const parts: string[] = []
  if (input.focusMinutes > 0) {
    parts.push(i18n.t('summary.focus', { minutes: formatMinutes(input.focusMinutes) }))
  } else {
    parts.push(i18n.t('summary.noFocus'))
  }
  const top = [...input.categories].sort((a, b) => b.minutes - a.minutes)[0]
  if (top && top.minutes > 0) {
    parts.push(i18n.t('summary.topCategory', { category: top.category, minutes: formatMinutes(top.minutes) }))
  }
  if (input.bestDayLabel) parts.push(i18n.t('summary.bestDay', { day: input.bestDayLabel }))
  if (input.focusProjectTitle) {
    parts.push(
      i18n.t('summary.project', {
        project: input.focusProjectTitle,
        minutes: formatMinutes(input.focusProjectMinutes)
      })
    )
  }
  if (input.doneCount > 0) parts.push(plural('summary.done', input.doneCount))
  if ((input.goalMetDays ?? 0) > 0) parts.push(plural('summary.goalMet', input.goalMetDays ?? 0))
  if ((input.guitarMinutes ?? 0) > 0) {
    parts.push(i18n.t('summary.guitar', { minutes: formatMinutes(input.guitarMinutes ?? 0) }))
  }
  if (input.namaz && input.namaz.marked > 0) {
    const { marked, total, streak } = input.namaz
    parts.push(
      streak > 0
        ? i18n.t('summary.namazStreak', { marked, total, count: streak })
        : i18n.t('summary.namaz', { marked, total })
    )
  }
  if (input.stuck.length > 0) {
    const first = input.stuck[0]
    parts.push(plural('summary.stuck', first.days, { title: first.title }))
  }
  return parts.join(' ')
}

export function doneGroupsInDays(items: Item[], days: string[]): { key: string; items: Item[] }[] {
  const set = new Set(days)
  const groups = new Map<string, Item[]>()
  for (const item of items) {
    if (!item.done || !item.completedAt || item.kind === 'habit') continue
    const key = isoToDateKey(item.completedAt)
    if (!set.has(key)) continue
    const list = groups.get(key) ?? []
    list.push(item)
    groups.set(key, list)
  }
  return [...groups.entries()]
    .map(([key, list]) => ({
      key,
      items: list.sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
    }))
    .sort((a, b) => b.key.localeCompare(a.key))
}
