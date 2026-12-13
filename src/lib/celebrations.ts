/**
 * Pure celebration detectors. Deliberately reads only planner data:
 * Today's 3 items, focus sessions, habits and syllabus chapters.
 * Worship data (namaz, fasting, Quran, Ramadan check-ins) and money
 * have no detectors here by construction — no celebration can fire for them.
 */

import type { CelebrationsSettings, Item } from '../types'

export type MilestoneKey =
  | 'firstFocus'
  | 'firstAllHabits'
  | 'streak7'
  | 'streak14'
  | 'streak30'
  | 'streak60'
  | 'streak100'
  | 'firstBackup'
  | 'syllabus100'

export const STREAK_MILESTONES = [7, 14, 30, 60, 100] as const

export function streakFlag(days: number): MilestoneKey | null {
  return STREAK_MILESTONES.includes(days as (typeof STREAK_MILESTONES)[number])
    ? (`streak${days}` as MilestoneKey)
    : null
}

/** Earned streak chips for a habit detail screen (threshold crossed). */
export function earnedStreakMilestones(currentStreak: number): number[] {
  return STREAK_MILESTONES.filter((days) => currentStreak >= days)
}

/** Today's 3 slots completed today (habits/projects excluded, capped at 3). */
export function completedSlotsToday(items: Item[], today: string): number {
  const done = items.filter(
    (item) =>
      item.scheduledFor === today && item.done && item.kind !== 'habit' && item.kind !== 'project'
  ).length
  return Math.min(3, done)
}

export function shouldCelebrateThree(
  settings: CelebrationsSettings,
  completed: number,
  today: string
): boolean {
  return settings.enabled && completed >= 3 && settings.lastThreeDate !== today
}

export interface MilestoneInput {
  settings: CelebrationsSettings
  focusSessions: number
  /** All active habits ticked today. */
  allHabitsToday: boolean
  /** Highest current streak across habits today. */
  maxHabitStreak: number
  hasBackup: boolean
  syllabusComplete: boolean
}

/** Milestones that are newly earned and not yet seen, in a calm order. */
export function newlyEarned(input: MilestoneInput): MilestoneKey[] {
  const { settings } = input
  if (!settings.enabled) return []
  const earned: MilestoneKey[] = []
  if (input.focusSessions > 0 && !settings.firstFocus) earned.push('firstFocus')
  if (input.allHabitsToday && !settings.firstAllHabits) earned.push('firstAllHabits')
  const flag = streakFlag(input.maxHabitStreak)
  if (flag && !settings[flag]) earned.push(flag)
  if (input.hasBackup && !settings.firstBackup) earned.push('firstBackup')
  if (input.syllabusComplete && !settings.syllabus100) earned.push('syllabus100')
  return earned
}

/** First-backup celebration bus (backup.ts emits, the host displays). */
type FirstBackupListener = () => void
const firstBackupListeners = new Set<FirstBackupListener>()
export function subscribeFirstBackup(listener: FirstBackupListener): () => void {
  firstBackupListeners.add(listener)
  return () => firstBackupListeners.delete(listener)
}
export function emitFirstBackupCelebration(): void {
  for (const listener of firstBackupListeners) listener()
}

/** True when at least one chapter of a subject exists and all are studied. */
export function subjectFullyStudied(statuses: string[]): boolean {
  return statuses.length > 0 && statuses.every((status) => status === 'studied' || status === 'revised')
}
