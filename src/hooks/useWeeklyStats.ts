import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { getMeta } from '../db/actions'
import type { Item, Settings } from '../types'
import { addDays, todayKey } from '../lib/dates'
import { parseWeeklyFocus } from '../lib/weeklyFocus'
import { goalMetDays } from '../lib/focusGoal'
import { namazWeekStats } from '../features/namaz/stats'
import {
  bestDayIndex,
  buildWeekSummary,
  categoryTotals,
  compareFocus,
  doneGroupsInDays,
  focusProjectSplit,
  focusSessionsOnDays,
  habitStreak,
  habitWeekCompletion,
  minutesByDay,
  startOfWeek,
  stuckProjects,
  weekdayLong,
  weekRangeFor,
  type CategoryTotal,
  type StuckProject,
  type WeekRange
} from '../lib/stats'

export interface WeeklyStats {
  range: WeekRange
  previousRange: WeekRange
  currentMinutes: number
  previousMinutes: number
  delta: number
  daily: { key: string; label: string; minutes: number }[]
  bestIndex: number | null
  bestDayLabel: string | null
  categories: CategoryTotal[]
  doneGroups: { key: string; items: Item[] }[]
  doneCount: number
  habits: { id: number; title: string; streak: number; ticked: number; percent: number }[]
  stuck: StuckProject[]
  focusProject: Item | null
  focusSplit: { focus: number; other: number }
  summary: string
}

export function useWeeklyStats(weekStart: string, settings: Settings): WeeklyStats | undefined {
  return useLiveQuery(async () => {
    const [sessions, items, habitLogs, focusRaw, namazLogs] = await Promise.all([
      db.sessions.toArray(),
      db.items.toArray(),
      db.habitLogs.toArray(),
      getMeta('weeklyFocus'),
      db.namazLogs.toArray()
    ])

    const range = weekRangeFor(weekStart, settings.weekStartsOn)
    const previousRange = weekRangeFor(addDays(range.start, -7), settings.weekStartsOn)
    const focusSessions = focusSessionsOnDays(sessions, range.days)
    const comparison = compareFocus(sessions, range.days, previousRange.days)
    const values = minutesByDay(sessions, range.days)
    const bestIndex = bestDayIndex(values)
    const categories = categoryTotals(focusSessions, settings.categories)

    const doneGroups = doneGroupsInDays(items, range.days)
    const doneCount = doneGroups.reduce((sum, group) => sum + group.items.length, 0)

    const logsByHabit = new Map<number, Set<string>>()
    for (const log of habitLogs) {
      const set = logsByHabit.get(log.habitId) ?? new Set<string>()
      set.add(log.date)
      logsByHabit.set(log.habitId, set)
    }

    const today = todayKey()
    const habits = items
      .filter((item) => item.kind === 'habit' && !item.done)
      .map((habit) => {
        const dates = logsByHabit.get(habit.id) ?? new Set<string>()
        const completion = habitWeekCompletion(dates, range.days)
        return {
          id: habit.id,
          title: habit.title,
          streak: habitStreak(dates, today),
          ticked: completion.ticked,
          percent: completion.percent
        }
      })
      .sort((a, b) => b.streak - a.streak)

    const stuck = stuckProjects(
      items.filter((item) => item.kind === 'project'),
      items,
      sessions,
      today
    )

    const focus = parseWeeklyFocus(focusRaw)
    const focusProject =
      focus?.projectId != null && focus.weekStart === range.start
        ? items.find((item) => item.id === focus.projectId && item.kind === 'project' && !item.done) ?? null
        : null
    const split = focusProjectSplit(focusSessions, focusProject?.id ?? null)

    const namaz = namazWeekStats(namazLogs, range.days, today)
    const goalDays = goalMetDays(
      settings.focusGoalHistory,
      range.days.map((date, i) => ({ date, minutes: values[i] ?? 0 }))
    )
    const guitarMinutes = focusSessions
      .filter((s) => s.category.toLowerCase() === 'guitar')
      .reduce((sum, s) => sum + Math.max(0, s.durationMinutes), 0)
    const summary = buildWeekSummary({
      focusMinutes: comparison.current,
      doneCount,
      categories,
      bestDayLabel: bestIndex == null ? null : weekdayLong(range.days[bestIndex]),
      focusProjectTitle: focusProject?.title ?? null,
      focusProjectMinutes: split.focus,
      stuck,
      namaz: settings.namaz.includeInSummary
        ? { marked: namaz.marked, total: namaz.total, streak: namaz.streak }
        : undefined,
      goalMetDays: goalDays,
      guitarMinutes
    })

    return {
      range,
      previousRange,
      currentMinutes: comparison.current,
      previousMinutes: comparison.previous,
      delta: comparison.delta,
      daily: range.days.map((key, index) => ({
        key,
        label: new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(
          new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10)))
        ),
        minutes: values[index]
      })),
      bestIndex,
      bestDayLabel: bestIndex == null ? null : weekdayLong(range.days[bestIndex]),
      categories,
      doneGroups,
      doneCount,
      habits,
      stuck,
      focusProject,
      focusSplit: split,
      summary
    }
  }, [weekStart, settings.weekStartsOn, settings.categories, settings.namaz.includeInSummary, settings.focusGoalHistory])
}

/** Convenience: the Monday (or configured week start) of the current week. */
export function currentWeekStart(settings: Settings, today = todayKey()): string {
  return startOfWeek(today, settings.weekStartsOn)
}
