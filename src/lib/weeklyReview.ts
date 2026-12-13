import type {
  Attendance,
  Exam,
  FocusGoalEntry,
  HabitLog,
  Item,
  Session,
  Subject,
  WeeklyReview,
  WeeklyReviewSettings,
  WeeklyReviewSnapshot
} from '../types'
import { addDays } from './dates'
import { goalMetDays } from './focusGoal'
import { bunkInfo } from './academics/attendance'
import {
  compareFocus,
  minutesByDay,
  startOfWeek,
  weekRangeFor
} from './stats'

/**
 * Weekly review dates and look-back snapshot. Pure functions over plain
 * data: no clock access except through the passed `now`, and weekday math
 * is anchored at local noon so DST shifts cannot move a day boundary.
 */

function parseKey(dateKey: string): [number, number, number] {
  const [y, m, d] = dateKey.split('-').map(Number)
  return [y ?? 1970, m ?? 1, d ?? 1]
}

function toKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Date (YYYY-MM-DD) of the most recent `scheduledDay` on or before `dateKey`. */
export function latestScheduledDate(dateKey: string, scheduledDay: number): string {
  const [y, m, d] = parseKey(dateKey)
  const base = new Date(y, m - 1, d, 12)
  const back = (base.getDay() - scheduledDay + 7) % 7
  base.setDate(base.getDate() - back)
  return toKey(base)
}

/**
 * The week a review belongs to when done on `dateKey`: the week containing
 * the most recent scheduled review day. Done late (Mon/Tue after a Sunday
 * review day) still belongs to the scheduled day's week.
 */
export function reviewWeekKey(dateKey: string, weekStartsOn: number, scheduledDay: number): string {
  return startOfWeek(latestScheduledDate(dateKey, scheduledDay), weekStartsOn)
}

export interface ReviewWindow {
  /** YYYY-MM-DD of the scheduled review day this window belongs to. */
  scheduledDate: string
  /** Local datetime the window opens (scheduled day at the chosen time). */
  opensAt: Date
  /** Local datetime the window closes (scheduled day + 2 days, 23:59:59). */
  closesAt: Date
  weekKey: string
}

export function reviewWindow(
  now: Date,
  cfg: Pick<WeeklyReviewSettings, 'day' | 'time'>,
  weekStartsOn: number
): ReviewWindow {
  const todayKey = toKey(now)
  const scheduledDate = latestScheduledDate(todayKey, cfg.day)
  const [y, m, d] = parseKey(scheduledDate)
  const [hh, mm] = cfg.time.split(':').map(Number)
  const opensAt = new Date(y, m - 1, d, hh ?? 18, mm ?? 0, 0, 0)
  const closesAt = new Date(y, m - 1, d + 2, 23, 59, 59, 999)
  return {
    scheduledDate,
    opensAt,
    closesAt,
    weekKey: startOfWeek(scheduledDate, weekStartsOn)
  }
}

/**
 * Home-card visibility: enabled, inside [scheduled moment, scheduled+2d
 * end of day], and that week not yet completed.
 */
export function reviewCardVisible(
  now: Date,
  cfg: WeeklyReviewSettings,
  weekStartsOn: number,
  completedWeekStarts: ReadonlySet<string>
): boolean {
  if (!cfg.enabled) return false
  const window = reviewWindow(now, cfg, weekStartsOn)
  if (now < window.opensAt || now > window.closesAt) return false
  return !completedWeekStarts.has(window.weekKey)
}

export function overdueItems(items: readonly Item[], today: string): Item[] {
  return items.filter(
    (item) =>
      !item.done &&
      (item.kind === 'task' || item.kind === 'deadline') &&
      item.dueDate !== null &&
      item.dueDate < today
  )
}

/** Inbox items sitting in Later for more than 14 days. */
export function staleItems(items: readonly Item[], today: string): Item[] {
  const cutoff = addDays(today, -14)
  return items.filter(
    (item) =>
      !item.done &&
      (item.kind === 'task' || item.kind === 'deadline') &&
      item.scheduledFor === null &&
      item.projectId == null &&
      item.createdAt.slice(0, 10) <= cutoff
  )
}

export interface SnapshotInput {
  sessions: readonly Session[]
  items: readonly Item[]
  habitLogs: readonly HabitLog[]
  subjects: readonly Subject[]
  attendance: readonly Attendance[]
  exams: readonly Exam[]
  focusGoalHistory: readonly FocusGoalEntry[]
  weekStart: string
  weekStartsOn: number
  today: string
  defaultAttendanceTarget: number
  previousReview: Pick<WeeklyReview, 'goals'> | null
  prayerLine: string | null
}

export function buildSnapshot(input: SnapshotInput): WeeklyReviewSnapshot {
  const range = weekRangeFor(input.weekStart, input.weekStartsOn)
  const previousRange = weekRangeFor(addDays(range.start, -7), input.weekStartsOn)
  const comparison = compareFocus([...input.sessions], range.days, previousRange.days)
  const minutes = minutesByDay([...input.sessions], range.days)
  const daySet = new Set(range.days)
  const tasksDone = input.items.filter(
    (item) =>
      item.done &&
      item.completedAt !== null &&
      daySet.has(item.completedAt.slice(0, 10))
  ).length

  const habitIds = new Set(
    input.items.filter((i) => i.kind === 'habit' && !i.archived).map((i) => i.id!)
  )
  const daysSoFar = range.days.filter((d) => d <= input.today).length || range.days.length
  const doneHabitDays = new Set(
    input.habitLogs
      .filter((log) => log.status === 'done' && habitIds.has(log.habitId) && daySet.has(log.date))
      .map((log) => `${log.habitId}:${log.date}`)
  ).size
  const habitPercent =
    habitIds.size === 0
      ? 0
      : Math.min(100, Math.round((doneHabitDays / (habitIds.size * daysSoFar)) * 100))

  const belowTargetSubjects: string[] = []
  for (const subject of input.subjects) {
    if (subject.archived) continue
    const rows = input.attendance.filter((r) => r.subjectId === subject.id)
    const attended = rows.filter((r) => r.status === 'present').length + (subject.manualAttended ?? 0)
    const total = rows.length + (subject.manualTotal ?? 0)
    const target = subject.attendanceTarget ?? input.defaultAttendanceTarget
    const info = bunkInfo(attended, total, target)
    if (info.percentage !== null && info.percentage < target) belowTargetSubjects.push(subject.name)
  }

  const examsNext14Days = input.exams.filter(
    (exam) => exam.date >= input.today && exam.date <= addDays(input.today, 14)
  ).length

  const staleProjects = input.items.filter((item) => {
    if (item.kind !== 'project' || item.done || item.paused) return false
    const cutoff = addDays(input.today, -7)
    if (item.updatedAt.slice(0, 10) >= cutoff) return false
    const taskActivity = input.items
      .filter((child) => child.projectId === item.id)
      .some((child) => child.updatedAt.slice(0, 10) >= cutoff)
    const sessionActivity = input.sessions.some(
      (s) => s.projectId === item.id && s.startedAt.slice(0, 10) >= cutoff
    )
    return !taskActivity && !sessionActivity
  }).length

  const prevGoals = input.previousReview?.goals ?? []
  return {
    focusMinutes: comparison.current,
    focusDeltaMinutes: comparison.delta,
    goalMetDays: goalMetDays(
      input.focusGoalHistory,
      range.days.map((date, i) => ({ date, minutes: minutes[i] ?? 0 }))
    ),
    tasksDone,
    habitPercent,
    belowTargetSubjects,
    examsNext14Days,
    staleProjects,
    lastWeekGoalsDone: prevGoals.filter((g) => g.done).length,
    lastWeekGoalsTotal: prevGoals.length,
    prayerLine: input.prayerLine
  }
}

/** Deadlines and exams in the next `days` days from `today` (inclusive). */
export function upcomingWeekItems(
  items: readonly Item[],
  exams: readonly Exam[],
  today: string,
  days = 7
): { deadlines: Item[]; exams: Exam[] } {
  const end = addDays(today, days - 1)
  return {
    deadlines: items
      .filter(
        (item) =>
          !item.done &&
          item.kind === 'deadline' &&
          item.dueDate !== null &&
          item.dueDate >= today &&
          item.dueDate <= end
      )
      .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? '')),
    exams: exams
      .filter((exam) => exam.date >= today && exam.date <= end)
      .sort((a, b) => a.date.localeCompare(b.date))
  }
}
