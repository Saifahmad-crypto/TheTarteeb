import { useEffect } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import { ensureSeason } from '../../db/ramadanActions'
import { useSettings } from '../../hooks/useSettings'
import { todayKey } from '../../lib/dates'
import { autoWindow, modeActive } from '../../lib/ramadanDates'
import type { RamadanSeason } from '../../types'
import { isModuleOn } from '../../modules/registry'

export interface RamadanState {
  today: string
  season: RamadanSeason | null
  window: 'before' | 'active' | 'after' | 'none'
  active: boolean
  /** True when the near card should show (7 days before, not dismissed). */
  nearPrompt: boolean
}

export function useRamadan(): RamadanState {
  const { settings, ready } = useSettings()
  const today = todayKey()
  const ramadan = settings.ramadan
  const seasons = useLiveQuery(() => db.ramadanSeasons.toArray(), []) ?? []

  // Create the current season record once, outside any live query.
  const moduleOn = isModuleOn(settings.modules, 'ramadan')
  useEffect(() => {
    if (!ready || !moduleOn || ramadan.mode === 'off') return
    let cancelled = false
    void ensureSeason(today, ramadan).then(() => {
      if (cancelled) return
    })
    return () => {
      cancelled = true
    }
    // Only the mode/manual start matter here; the settings object identity
    // changes on every settings write and must not retrigger creation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, today, ramadan.mode, ramadan.manualStart, moduleOn])

  const sorted = [...seasons].sort((a, b) => (a.start < b.start ? 1 : -1))
  const season =
    sorted.find((entry) => modeActive(ramadan.mode, today, entry)) ??
    (ramadan.mode === 'on'
      ? sorted.find((entry) => entry.start <= today) ?? sorted[0] ?? null
      : sorted.find((entry) => autoWindow(today, entry) !== 'after') ?? null)
  const windowKind = season ? autoWindow(today, season) : 'none'
  const active =
    moduleOn && season
      ? modeActive(ramadan.mode, today, season) || (ramadan.mode === 'on' && windowKind === 'active')
      : false
  const nearPrompt =
    moduleOn &&
    ramadan.mode === 'auto' &&
    windowKind === 'before' &&
    season != null &&
    ramadan.autoPromptDismissedFor !== season.id

  return { today, season: season ?? null, window: windowKind, active, nearPrompt }
}
