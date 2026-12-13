/** Ramadan .ics: local floating times, VALARMs, stable UIDs. */

import type { CalendarEvent } from '../features/reminders/ics'
import { buildIcs, downloadIcs } from '../features/reminders/ics'
import type { NamazSettings, RamadanSeason, RamadanSettings } from '../types'
import { addDaysKey, seasonMonthLength } from './ramadanDates'
import { ramadanTimesForDay } from './ramadanTimes'

export interface RamadanIcsLabels {
  sehriEnd: string
  iftar: string
  taraweeh: string
  /** The same honest note used elsewhere in the app. */
  note: string
  location: string
}

export function ramadanEvents(
  season: RamadanSeason,
  namaz: NamazSettings,
  settings: RamadanSettings,
  labels: RamadanIcsLabels
): CalendarEvent[] {
  const events: CalendarEvent[] = []
  const days = seasonMonthLength(season)
  const times = { sehriMarginMin: settings.sehriMarginMin, iftarAdjustMin: settings.iftarAdjustMin }
  for (let offset = 0; offset < days; offset += 1) {
    const date = addDaysKey(season.start, offset)
    const day = ramadanTimesForDay(date, namaz, times)
    const description = `${labels.note} ${labels.location}`
    events.push({
      uid: `ramadan-${season.id}-${date}-sehri@tarteeb.local`,
      start: day.sehriEnd,
      end: new Date(day.sehriEnd.getTime() + 10 * 60_000),
      summary: `${labels.sehriEnd} — ${labels.location}`,
      description,
      location: labels.location,
      alarmMinutes: settings.icsSehriAlarmMin,
      floating: true
    })
    events.push({
      uid: `ramadan-${season.id}-${date}-iftar@tarteeb.local`,
      start: day.iftar,
      end: new Date(day.iftar.getTime() + 20 * 60_000),
      summary: `${labels.iftar} — ${labels.location}`,
      description,
      location: labels.location,
      alarmMinutes: settings.icsIftarAlarmMin,
      floating: true
    })
    if (settings.taraweehInIcs) {
      events.push({
        uid: `ramadan-${season.id}-${date}-taraweeh@tarteeb.local`,
        start: day.taraweeh,
        end: new Date(day.taraweeh.getTime() + 60 * 60_000),
        summary: `${labels.taraweeh} — ${labels.location}`,
        description,
        location: labels.location,
        floating: true
      })
    }
  }
  return events
}

export function buildRamadanIcs(
  season: RamadanSeason,
  namaz: NamazSettings,
  settings: RamadanSettings,
  labels: RamadanIcsLabels,
  now: Date = new Date()
): string {
  return buildIcs(ramadanEvents(season, namaz, settings, labels), `Tarteeb — Ramadan ${season.id}`, now)
}

export function downloadRamadanIcs(
  season: RamadanSeason,
  namaz: NamazSettings,
  settings: RamadanSettings,
  labels: RamadanIcsLabels
): void {
  downloadIcs(`tarteeb-ramadan-${season.id}.ics`, buildRamadanIcs(season, namaz, settings, labels))
}
