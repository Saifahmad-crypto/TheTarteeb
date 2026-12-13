/** Ramadan data access. All writes go through Dexie so lastModifiedAt tracks. */

import { db } from './db'
import type {
  RamadanDay,
  RamadanMonthSummary,
  RamadanNight,
  RamadanSeason,
  RamadanSettings
} from '../types'
import { pushUndo } from '../lib/undoService'
import {
  addDaysKey,
  applyShift,
  dayDiffKey,
  eidMarkToSeason,
  estimateRamadanStart,
  hijriParts,
  seasonMonthLength
} from '../lib/ramadanDates'

export async function getSeasons(): Promise<RamadanSeason[]> {
  return db.ramadanSeasons.toArray()
}

export async function getSeason(id: string): Promise<RamadanSeason | undefined> {
  return db.ramadanSeasons.get(id)
}

export async function saveSeason(season: RamadanSeason): Promise<void> {
  await db.ramadanSeasons.put({ ...season, updatedAt: new Date().toISOString() })
}

/** Which Hijri year's Ramadan is near or running on this date. */
export function seasonIdForKey(key: string, settings: RamadanSettings): string | null {
  const manual = settings.manualStart
  const source = manual && key >= addDaysKey(manual, -7) ? manual : key
  const parts = hijriParts(source)
  if (parts && parts.month >= 9 && parts.month <= 10) return String(parts.year)
  if (parts && parts.month < 9) return String(parts.year)
  if (parts && parts.month > 10) return String(parts.year + 1)
  const year = Number(source.slice(0, 4))
  return Number.isFinite(year) ? String(year) : null
}

/** Creates (once) the season record for the current Ramadan. */
export async function ensureSeason(key: string, settings: RamadanSettings): Promise<RamadanSeason | null> {
  const id = seasonIdForKey(key, settings)
  if (!id) return null
  const existing = await db.ramadanSeasons.get(id)
  if (existing) return existing
  const estimated = estimateRamadanStart(Number(id)) ?? settings.manualStart
  if (!estimated) return null
  const start = settings.manualStart && seasonIdForKey(settings.manualStart, settings) === id
    ? settings.manualStart
    : applyShift(estimated, 0)
  const season: RamadanSeason = {
    id,
    estimatedStart: estimated,
    start,
    shift: dayDiffKey(estimated, start),
    manualStart: settings.manualStart ?? null,
    monthLength: null,
    eidDate: null,
    eidMark: null,
    setupDone: false,
    summary: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
  await db.ramadanSeasons.put(season)
  return season
}

export async function getDay(date: string): Promise<RamadanDay | undefined> {
  return db.ramadanDays.get(date)
}

export async function getDaysForSeason(season: string): Promise<RamadanDay[]> {
  return db.ramadanDays.where('season').equals(season).toArray()
}

export async function getNight(id: string): Promise<RamadanNight | undefined> {
  return db.ramadanNights.get(id)
}

export async function getNightsForSeason(season: string): Promise<RamadanNight[]> {
  return db.ramadanNights.where('season').equals(season).toArray()
}

export function emptyDay(date: string, season: string, day: number): RamadanDay {
  return {
    date,
    season,
    day,
    fast: null,
    sehriDone: false,
    iftarDone: false,
    taraweeh: null,
    quranPages: 0,
    juz: null,
    sadaqah: false,
    sadaqahNote: '',
    eidFitrSadaqah: false,
    updatedAt: new Date().toISOString()
  }
}

export function emptyNight(season: string, night: number): RamadanNight {
  return {
    id: `${season}-${night}`,
    season,
    night,
    qiyam: false,
    quran: false,
    dua: false,
    dhikr: false,
    updatedAt: new Date().toISOString()
  }
}

/** Writes one day and makes the previous value undoable (exact restore). */
export async function putDayWithUndo(next: RamadanDay, label: string): Promise<void> {
  const before = await db.ramadanDays.get(next.date)
  await db.ramadanDays.put({ ...next, updatedAt: new Date().toISOString() })
  pushUndo({
    label,
    items: [],
    subtasks: [],
    createdIds: [],
    ramadanDays: [{ date: next.date, before: before ?? null }]
  })
}

export async function putNightWithUndo(next: RamadanNight, label: string): Promise<void> {
  const before = await db.ramadanNights.get(next.id)
  await db.ramadanNights.put({ ...next, updatedAt: new Date().toISOString() })
  pushUndo({
    label,
    items: [],
    subtasks: [],
    createdIds: [],
    ramadanNights: [{ id: next.id, before: before ?? null }]
  })
}

export async function putSeasonWithUndo(next: RamadanSeason, label: string): Promise<void> {
  const before = await db.ramadanSeasons.get(next.id)
  await saveSeason(next)
  pushUndo({
    label,
    items: [],
    subtasks: [],
    createdIds: [],
    ramadanSeasons: [{ id: next.id, before: before ?? null }]
  })
}

/** Never assumes a month length: the user marks what actually happened. */
export async function markEid(season: RamadanSeason, mark: 'today' | 'tomorrow', key: string): Promise<RamadanSeason> {
  const resolved = eidMarkToSeason(season, mark, key)
  return {
    ...season,
    eidMark: mark,
    eidDate: resolved.eidDate,
    monthLength: resolved.monthLength,
    updatedAt: new Date().toISOString()
  }
}

/** Neutral month-end snapshot shown later in History (read-only). */
export async function buildSummary(season: RamadanSeason): Promise<RamadanMonthSummary> {
  const [days, nights] = await Promise.all([
    getDaysForSeason(season.id),
    getNightsForSeason(season.id)
  ])
  const inMonth = days.filter((day) => day.day >= 1 && day.day <= seasonMonthLength(season))
  return {
    season: season.id,
    days: inMonth.length,
    fasts: inMonth.filter((day) => day.fast === 'fasting').length,
    notFasting: inMonth.filter((day) => day.fast === 'not').length,
    qazaAtEnd: 0,
    pagesRead: inMonth.reduce((sum, day) => sum + Math.max(0, day.quranPages), 0),
    juzTicked: new Set(inMonth.map((day) => day.juz).filter((juz): juz is number => juz != null)).size,
    nightsMarked: nights.filter((night) => night.qiyam || night.quran || night.dua || night.dhikr).length,
    sadaqah: inMonth.filter((day) => day.sadaqah).length,
    generatedAt: new Date().toISOString()
  }
}

export async function finishSeason(season: RamadanSeason, qazaCount: number): Promise<RamadanSeason> {
  const summary = await buildSummary(season)
  return putSeasonWithUndo(
    { ...season, summary: { ...summary, qazaAtEnd: qazaCount }, updatedAt: new Date().toISOString() },
    season.id
  ).then(() => ({ ...season, summary: { ...summary, qazaAtEnd: qazaCount } }))
}
