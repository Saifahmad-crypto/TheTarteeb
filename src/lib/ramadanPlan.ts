/** Pure Quran-plan maths. Pages are whole numbers; targets round up. */

import type { RamadanQuranTarget } from '../types'

export interface QuranPlanInput {
  totalPages: number
  monthDays: number
  targetMode: RamadanQuranTarget
  targetDays: number
  pagesPerDay: number
  pagesRead: number
  /** Ramadan days that have started (1 on day 1). */
  daysElapsed: number
}

export interface QuranPlan {
  dailyTarget: number
  remainingPages: number
  daysLeft: number
  /** Ceil(remaining / days left); recalculated after a mid-month change. */
  remainingDailyTarget: number
  read: number
  expected: number
  status: 'complete' | 'onTrack' | 'behind' | 'ahead'
  behindPages: number
}

export function ceilDiv(a: number, b: number): number {
  if (b <= 0) return 0
  return Math.ceil(a / b)
}

export function buildQuranPlan(input: QuranPlanInput): QuranPlan {
  const total = Math.max(1, Math.floor(input.totalPages))
  const monthDays = Math.max(1, Math.min(30, Math.floor(input.monthDays)))
  const elapsed = Math.max(0, Math.min(monthDays, Math.floor(input.daysElapsed)))
  const read = Math.max(0, Math.floor(input.pagesRead))
  const dailyTarget =
    input.targetMode === 'pages'
      ? Math.max(1, Math.floor(input.pagesPerDay))
      : ceilDiv(total, Math.max(1, Math.floor(input.targetDays)))
  const remainingPages = Math.max(0, total - read)
  const daysLeft = Math.max(0, monthDays - elapsed)
  const remainingDailyTarget = remainingPages === 0 ? 0 : ceilDiv(remainingPages, Math.max(1, daysLeft))
  const expected = Math.min(total, dailyTarget * elapsed)
  let status: QuranPlan['status']
  if (remainingPages === 0) status = 'complete'
  else if (read > expected) status = 'ahead'
  else if (read < expected) status = 'behind'
  else status = 'onTrack'
  return {
    dailyTarget,
    remainingPages,
    daysLeft,
    remainingDailyTarget,
    read,
    expected,
    status,
    behindPages: Math.max(0, expected - read)
  }
}
