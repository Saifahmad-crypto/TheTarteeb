import type { HabitLog, Item, NamazLog, PracticeLog, Session } from '../types'
import { goalMinutesForDate } from './focusGoal'
import type { FocusGoalEntry } from '../types'

export type HeatmapMetric = 'focus' | 'tasks' | 'habits' | 'namaz' | 'goal' | 'guitar'

export interface HeatmapDay {
  /** YYYY-MM-DD */
  date: string
  value: number
  intensity: 0 | 1 | 2 | 3 | 4
  hasData: boolean
}

export interface HeatmapWeek {
  /** YYYY-MM-DD (week start) */
  weekStart: string
  days: HeatmapDay[]
}

export interface HeatmapData {
  weeks: HeatmapWeek[]
  currentStreak: number
  longestStreak: number
  totalValue: number
  metric: HeatmapMetric
}

export interface HeatmapOptions {
  metric: HeatmapMetric
  weekCount: number
  weekStartsOn: number
  today: string
}

function toKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Week start for a given date, honouring the user's weekStartsOn. */
export function weekStartOf(date: string, weekStartsOn: number): string {
  const d = new Date(`${date}T00:00:00`)
  const offset = (d.getDay() - weekStartsOn + 7) % 7
  d.setDate(d.getDate() - offset)
  return toKey(d)
}

/** Last N week starts, oldest first, ending with the week that contains today. */
export function weekStarts(count: number, weekStartsOn: number, today: string): string[] {
  const weeks: string[] = []
  let current = weekStartOf(today, weekStartsOn)
  for (let i = 0; i < count; i += 1) {
    weeks.unshift(current)
    const d = new Date(`${current}T00:00:00`)
    d.setDate(d.getDate() - 7)
    current = toKey(d)
  }
  return weeks
}

export function weekDays(weekStart: string): string[] {
  const base = new Date(`${weekStart}T00:00:00`)
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(base.getTime())
    d.setDate(d.getDate() + i)
    return toKey(d)
  })
}

/** Five quantile thresholds from the data's own positive values. */
export function quantileLevels(values: number[]): number[] {
  const sorted = values.filter((v) => v > 0).sort((a, b) => a - b)
  if (sorted.length === 0) return [0, 0, 0, 0, 0]
  const quantile = (q: number): number => {
    const rank = q * (sorted.length - 1)
    const lower = Math.floor(rank)
    const upper = Math.ceil(rank)
    if (lower === upper) return sorted[lower]
    const frac = rank - lower
    return sorted[lower] + (sorted[upper] - sorted[lower]) * frac
  }
  return [quantile(0.2), quantile(0.4), quantile(0.6), quantile(0.8), quantile(1)]
}

export function intensityFor(value: number, levels: number[]): 0 | 1 | 2 | 3 | 4 {
  if (value <= 0) return 0
  if (value >= levels[4]) return 4
  if (value >= levels[3]) return 3
  if (value >= levels[2]) return 2
  return 1
}

/** A day "counts" for the streak based on the metric's own definition. */
function countsForStreak(metric: HeatmapMetric, value: number): boolean {
  if (metric === 'namaz') return value >= 5
  if (metric === 'habits') return value >= 100
  return value > 0
}

function currentStreakFor(
  metric: HeatmapMetric,
  values: Map<string, number>,
  today: string
): number {
  let streak = 0
  const d = new Date(`${today}T00:00:00`)
  for (let i = 0; i < 365; i += 1) {
    const key = toKey(d)
    if (countsForStreak(metric, values.get(key) ?? 0)) {
      streak += 1
    } else if (i === 0) {
      // Today may still be in progress; a miss today does not break yesterday's streak.
    } else {
      break
    }
    d.setDate(d.getDate() - 1)
  }
  return streak
}

function longestStreakFor(metric: HeatmapMetric, days: string[], values: Map<string, number>): number {
  let best = 0
  let run = 0
  for (const day of days) {
    if (countsForStreak(metric, values.get(day) ?? 0)) {
      run += 1
      best = Math.max(best, run)
    } else {
      run = 0
    }
  }
  return best
}

export interface HeatmapSources {
  items: Item[]
  habitLogs: HabitLog[]
  namazLogs: NamazLog[]
  /** Optional focus history; enables the focus-minutes metric. */
  sessions?: Session[]
  /** Goal history; enables the goal-met metric. */
  focusGoalHistory?: readonly FocusGoalEntry[]
  /** Manual practice logs; counted by the guitar metric. */
  practiceLogs?: readonly PracticeLog[]
}

/**
 * Builds heatmap data for one metric. Pure: no side effects, no clock access
 * beyond the passed `today`.
 */
export function buildHeatmap(sources: HeatmapSources, options: HeatmapOptions): HeatmapData {
  const { metric, weekCount, weekStartsOn, today } = options
  const weeks = weekStarts(weekCount, weekStartsOn, today)
  const allDays = weeks.flatMap(weekDays)

  const values = new Map<string, number>()
  for (const day of allDays) values.set(day, 0)

  const add = (day: string, amount: number) => {
    if (!values.has(day)) return
    values.set(day, (values.get(day) ?? 0) + amount)
  }

  if (metric === 'focus' || metric === 'goal') {
    for (const session of sources.sessions ?? []) {
      if (session.type !== 'focus' || !session.completed) continue
      add(session.startedAt.slice(0, 10), Math.max(0, session.durationMinutes))
    }
    if (metric === 'goal') {
      const history = sources.focusGoalHistory ?? []
      for (const day of allDays) {
        const goal = goalMinutesForDate(history, day)
        const minutes = values.get(day) ?? 0
        values.set(day, goal !== null && minutes >= goal ? minutes : 0)
      }
    }
  } else if (metric === 'guitar') {
    for (const session of sources.sessions ?? []) {
      if (
        session.type !== 'focus' ||
        !session.completed ||
        session.category.toLowerCase() !== 'guitar'
      ) {
        continue
      }
      add(session.startedAt.slice(0, 10), Math.max(0, session.durationMinutes))
    }
    for (const log of sources.practiceLogs ?? []) {
      add(log.date, Math.max(0, log.minutes))
    }
  } else if (metric === 'tasks') {
    for (const item of sources.items) {
      if (item.done && item.completedAt && item.kind !== 'habit') {
        add(item.completedAt.slice(0, 10), 1)
      }
    }
  } else if (metric === 'habits') {
    const habitIds = new Set<number>(sources.habitLogs.map((l) => l.habitId))
    for (const item of sources.items) if (item.kind === 'habit') habitIds.add(item.id)
    const totalHabits = habitIds.size || 1
    for (const log of sources.habitLogs) add(log.date, 1)
    for (const day of allDays) {
      values.set(day, Math.round(((values.get(day) ?? 0) / totalHabits) * 100))
    }
  } else {
    for (const log of sources.namazLogs) add(log.date, 1)
  }

  const levels = quantileLevels([...values.values()])

  const heatmapWeeks: HeatmapWeek[] = weeks.map((weekStart) => ({
    weekStart,
    days: weekDays(weekStart).map((date) => {
      const value = values.get(date) ?? 0
      return { date, value, intensity: intensityFor(value, levels), hasData: value > 0 }
    })
  }))

  return {
    weeks: heatmapWeeks,
    currentStreak: currentStreakFor(metric, values, today),
    longestStreak: longestStreakFor(metric, allDays, values),
    totalValue: [...values.values()].reduce((sum, v) => sum + v, 0),
    metric
  }
}

export function metricLabel(metric: HeatmapMetric, t: (key: string) => string): string {
  switch (metric) {
    case 'focus':
      return t('heatmap.metricFocus')
    case 'tasks':
      return t('heatmap.metricTasks')
    case 'habits':
      return t('heatmap.metricHabits')
    case 'namaz':
      return t('heatmap.metricNamaz')
    case 'goal':
      return t('heatmap.metricGoal')
    case 'guitar':
      return t('heatmap.metricGuitar')
  }
}

export function metricUnit(metric: HeatmapMetric): string {
  switch (metric) {
    case 'focus':
      return 'min'
    case 'tasks':
      return 'tasks'
    case 'habits':
      return '%'
    case 'namaz':
      return '/5'
    case 'goal':
      return 'min'
    case 'guitar':
      return 'min'
  }
}

export function streakHelpText(metric: HeatmapMetric, t: (key: string) => string): string {
  switch (metric) {
    case 'focus':
    case 'tasks':
      return t('heatmap.streakFocusTasks')
    case 'habits':
      return t('heatmap.streakHabits')
    case 'namaz':
      return t('heatmap.streakNamaz')
    case 'goal':
      return t('heatmap.streakGoal')
    case 'guitar':
      return t('heatmap.streakGuitar')
  }
}
