/** Pure, descriptive insights maths. No causes claimed — only counts. */

import type { Item, NamazLog, Session } from '../types'
import { addDays, dayDiff } from './dates'

export interface InsightCard {
  id: 'bestTime' | 'bestWeekday' | 'sessionLength' | 'categories' | 'plannedDone' | 'taskFlow' | 'namaz'
  ready: boolean
  /** Minimum items required for this card. */
  minimum: number
  have: number
  /** Computed values (present only when ready). */
  data: Record<string, unknown>
}

export interface InsightsInput {
  sessions: Session[]
  items: Item[]
  namazLogs: NamazLog[]
  today: string
}

export type InsightsRange = '4w' | '12w' | 'all'

const HOUR_LABELS = Array.from({ length: 24 }, (_, h) => h)

function inRange(dateKey: string, today: string, range: InsightsRange): boolean {
  if (range === 'all') return true
  const days = range === '4w' ? 28 : 84
  return dayDiff(addDays(today, -(days - 1)), dateKey) >= 0 && dateKey <= today
}

export function bestTimeOfDay(sessions: Session[], today: string, range: InsightsRange): InsightCard {
  const focus = sessions.filter(
    (s) => s.type === 'focus' && inRange(s.startedAt.slice(0, 10), today, range)
  )
  const histogram = HOUR_LABELS.map((hour) => ({
    hour,
    minutes: focus
      .filter((s) => new Date(s.startedAt).getHours() === hour)
      .reduce((sum, s) => sum + s.durationMinutes, 0)
  }))
  const best = histogram.length
    ? histogram.reduce((max, cur) => (cur.minutes > max.minutes ? cur : max), histogram[0])
    : null
  return {
    id: 'bestTime',
    ready: focus.length >= 10,
    minimum: 10,
    have: focus.length,
    data: { histogram, bestHour: best?.hour ?? null, bestMinutes: best?.minutes ?? 0 }
  }
}

export function bestWeekday(sessions: Session[], items: Item[], today: string, range: InsightsRange): InsightCard {
  const focus = sessions.filter(
    (s) => s.type === 'focus' && inRange(s.startedAt.slice(0, 10), today, range)
  )
  const weeks = range === '4w' ? 4 : range === '12w' ? 12 : 52
  const done = items.filter(
    (i) => i.done && i.completedAt && inRange(i.completedAt.slice(0, 10), today, range)
  )
  const byWeekday = (keys: string[]) =>
    Array.from({ length: 7 }, (_, weekday) => ({
      weekday,
      count: keys.filter((key) => new Date(`${key}T12:00:00`).getDay() === weekday).length
    }))
  const focusByDay = byWeekday(focus.map((s) => s.startedAt.slice(0, 10)))
  const tasksByDay = byWeekday(done.map((i) => i.completedAt!.slice(0, 10)))
  const bestFocus = focusByDay.reduce((max, cur) => (cur.count > max.count ? cur : max), focusByDay[0])
  const bestTasks = tasksByDay.reduce((max, cur) => (cur.count > max.count ? cur : max), tasksByDay[0])
  const weeksOfData = Math.max(
    0,
    Math.min(weeks, Math.floor(dayDiff(focus[0]?.startedAt.slice(0, 10) ?? today, today) / 7) || 0)
  )
  void weeksOfData
  return {
    id: 'bestWeekday',
    ready: done.length >= 7 && focus.length >= 7,
    minimum: 7,
    have: Math.min(done.length, focus.length),
    data: {
      focusByDay,
      tasksByDay,
      bestFocusWeekday: bestFocus.weekday,
      bestTasksWeekday: bestTasks.weekday
    }
  }
}

export function sessionStats(sessions: Session[], today: string, range: InsightsRange): InsightCard {
  const focus = sessions.filter(
    (s) => s.type === 'focus' && inRange(s.startedAt.slice(0, 10), today, range)
  )
  const finished = focus.filter((s) => s.completed).length
  const average =
    focus.length === 0
      ? 0
      : Math.round(focus.reduce((sum, s) => sum + s.durationMinutes, 0) / focus.length)
  return {
    id: 'sessionLength',
    ready: focus.length >= 5,
    minimum: 5,
    have: focus.length,
    data: { average, finished, total: focus.length }
  }
}

export function categoryTrend(sessions: Session[], today: string): InsightCard {
  const focus = sessions.filter((s) => s.type === 'focus' && s.completed)
  const recentStart = addDays(today, -27)
  const totals = new Map<string, number>()
  for (const session of focus) {
    if (session.startedAt.slice(0, 10) < recentStart) continue
    totals.set(session.category, (totals.get(session.category) ?? 0) + session.durationMinutes)
  }
  const categories = [...totals.entries()]
    .map(([name, minutes]) => ({ name, minutes }))
    .sort((a, b) => b.minutes - a.minutes)
  return {
    id: 'categories',
    ready: categories.length > 0,
    minimum: 1,
    have: categories.length,
    data: { categories }
  }
}

export function plannedVsDone(items: Item[], today: string, range: InsightsRange): InsightCard {
  const scheduled = items.filter(
    (i) => i.scheduledStart && inRange(i.scheduledStart.slice(0, 10), today, range)
  )
  const done = scheduled.filter((i) => i.done).length
  const share = scheduled.length === 0 ? 0 : Math.round((done / scheduled.length) * 100)
  return {
    id: 'plannedDone',
    ready: scheduled.length >= 3,
    minimum: 3,
    have: scheduled.length,
    data: { scheduled: scheduled.length, done, share }
  }
}

export function taskFlow(items: Item[], today: string): InsightCard {
  const completed = items.filter((i) => i.done && i.completedAt)
  const avgDays =
    completed.length === 0
      ? 0
      : Math.round(
          completed.reduce((sum, i) => sum + Math.max(0, dayDiff(i.createdAt.slice(0, 10), i.completedAt!.slice(0, 10))), 0) /
            completed.length
        )
  const waiting = items.filter(
    (i) => !i.done && i.kind !== 'habit' && i.kind !== 'project' && dayDiff(i.createdAt.slice(0, 10), today) > 14
  ).length
  return {
    id: 'taskFlow',
    ready: completed.length >= 5,
    minimum: 5,
    have: completed.length,
    data: { avgDays, waiting }
  }
}

export function namazInsight(logs: NamazLog[], today: string, range: InsightsRange): InsightCard {
  const inWindow = logs.filter((l) => inRange(l.date, today, range))
  const byStatus = { ontime: 0, jamaat: 0, qaza: 0, done: 0 }
  const byPrayer = new Map<string, number>()
  for (const log of inWindow) {
    byStatus[log.status] = (byStatus[log.status] ?? 0) + 1
    byPrayer.set(log.prayer, (byPrayer.get(log.prayer) ?? 0) + 1)
  }
  const topPrayer =
    [...byPrayer.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
  return {
    id: 'namaz',
    ready: inWindow.length >= 10,
    minimum: 10,
    have: inWindow.length,
    data: { byStatus, topPrayer, total: inWindow.length }
  }
}

export function buildInsights(input: InsightsInput, range: InsightsRange, includeNamaz: boolean): InsightCard[] {
  const { sessions, items, namazLogs, today } = input
  const cards: InsightCard[] = [
    bestTimeOfDay(sessions, today, range),
    bestWeekday(sessions, items, today, range),
    sessionStats(sessions, today, range),
    categoryTrend(sessions, today),
    plannedVsDone(items, today, range),
    taskFlow(items, today)
  ]
  if (includeNamaz) cards.push(namazInsight(namazLogs, today, range))
  return cards
}
