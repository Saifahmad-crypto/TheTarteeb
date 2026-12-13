/** Sehri / Iftar times from the existing offline adhan calculation. */

import { computeDayPrayers } from '../features/namaz/prayer'
import type { NamazSettings } from '../types'

export interface RamadanDayTimes {
  date: string
  sehriEnd: Date
  iftar: Date
  taraweeh: Date
  /** Raw prayer times, for the night-at-Maghrib rule. */
  maghrib: Date
  fajr: Date
}

function shift(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000)
}

/**
 * Sehri ends = Fajr − margin. Iftar = Maghrib + adjustment. Taraweeh is
 * shown after Isha as information only. All per-prayer adjustments already
 * come from `computeDayPrayers`.
 */
export function ramadanTimesForDay(
  dateKey: string,
  namaz: NamazSettings,
  settings: { sehriMarginMin: number; iftarAdjustMin: number }
): RamadanDayTimes {
  const day = computeDayPrayers(dateKey, namaz)
  const margin = Math.max(0, Math.min(60, Math.trunc(settings.sehriMarginMin)))
  const adjust = Math.max(-30, Math.min(30, Math.trunc(settings.iftarAdjustMin)))
  return {
    date: dateKey,
    sehriEnd: shift(day.byKey.fajr, -margin),
    iftar: shift(day.byKey.maghrib, adjust),
    // Information only; 20 minutes after Isha is a display convention.
    taraweeh: shift(day.byKey.isha, 20),
    maghrib: day.byKey.maghrib,
    fajr: day.byKey.fajr
  }
}

export type RamadanNextMoment = 'sehri' | 'iftar' | 'taraweeh'

export interface RamadanCountdown {
  kind: RamadanNextMoment | 'done'
  at: Date | null
  inMs: number
}

/** Next of sehri-end and iftar; after iftar, Taraweeh (information only). */
export function nextRamadanMoment(times: RamadanDayTimes, now: Date): RamadanCountdown {
  const candidates: Array<{ kind: RamadanNextMoment; at: Date }> = [
    { kind: 'sehri', at: times.sehriEnd },
    { kind: 'iftar', at: times.iftar },
    { kind: 'taraweeh', at: times.taraweeh }
  ]
  const next = candidates.find((entry) => entry.at.getTime() > now.getTime())
  if (!next) return { kind: 'done', at: null, inMs: 0 }
  return { kind: next.kind, at: next.at, inMs: next.at.getTime() - now.getTime() }
}
