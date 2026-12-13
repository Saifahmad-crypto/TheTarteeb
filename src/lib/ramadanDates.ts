/**
 * Pure Ramadan calendar maths. No IndexedDB, no React, no i18n.
 *
 * All dates are local calendar date keys ("YYYY-MM-DD"). Conversions through
 * Intl use a UTC-noon anchor so the date never shifts with the device timezone.
 */

export type HijriCalendar = 'islamic-umalqura' | 'islamic-civil'
export type AutoWindow = 'before' | 'active' | 'after'

export interface HijriParts {
  year: number
  month: number
  day: number
  calendar: HijriCalendar
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** Date key from a Date's local calendar fields. */
export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Date key from a Date's UTC fields (used by the Intl conversions). */
export function utcKey(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
}

export function isValidKey(key: unknown): key is string {
  return typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key)
}

function utcNoon(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day, 12))
}

/** Add whole calendar days to a date key, DST-safe. */
export function addDaysKey(key: string, days: number): string {
  const date = utcNoon(key)
  date.setUTCDate(date.getUTCDate() + days)
  return utcKey(date)
}

/** Whole days from a to b (b minus a). */
export function dayDiffKey(a: string, b: string): number {
  const ms = utcNoon(b).getTime() - utcNoon(a).getTime()
  return Math.round(ms / 86_400_000)
}

function partsFor(key: string, calendar: HijriCalendar): HijriParts | null {
  try {
    const formatter = new Intl.DateTimeFormat(`en-u-ca-${calendar}`, {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
      timeZone: 'UTC'
    })
    const parts = formatter.formatToParts(utcNoon(key))
    const read = (type: Intl.DateTimeFormatPartTypes): number => {
      const value = parts.find((part) => part.type === type)?.value
      const parsed = Number(value)
      return Number.isFinite(parsed) ? parsed : Number.NaN
    }
    const year = read('year')
    const month = read('month')
    const day = read('day')
    if (![year, month, day].every(Number.isFinite)) return null
    return { year, month, day, calendar }
  } catch {
    return null
  }
}

let supportedCalendar: HijriCalendar | null | undefined

/** Umm al-Qura first, then the civil calendar. Null means manual entry only. */
export function hijriCalendar(): HijriCalendar | null {
  if (supportedCalendar !== undefined) return supportedCalendar
  supportedCalendar = partsFor('2027-02-08', 'islamic-umalqura') != null ? 'islamic-umalqura' : partsFor('2027-02-08', 'islamic-civil') != null ? 'islamic-civil' : null
  return supportedCalendar
}

/** Hijri date for a Gregorian date key, or null when Intl has no Hijri calendar. */
export function hijriParts(key: string): HijriParts | null {
  const calendar = hijriCalendar()
  return calendar ? partsFor(key, calendar) : null
}

/**
 * Estimate 1 Ramadan of a Hijri year from the calendar. The scan is bounded
 * around the lunar-to-solar approximation, so it is cheap and deterministic.
 */
export function estimateRamadanStart(hijriYear: number): string | null {
  if (!hijriCalendar()) return null
  if (!Number.isInteger(hijriYear) || hijriYear < 1300 || hijriYear > 1600) return null
  // Anchor: 1 Ramadan 1448 fell on 2027-02-08 in islamic-umalqura. Each
  // Islamic year is ~354.37 days, so scan a generous window around that
  // approximation and let Intl itself confirm the exact 1 Ramadan date.
  const anchor = utcNoon('2027-02-08')
  const approxOffset = Math.round((hijriYear - 1448) * 354.37)
  for (let offset = -45; offset <= 45; offset += 1) {
    const date = new Date(anchor.getTime())
    date.setUTCDate(date.getUTCDate() + approxOffset + offset)
    const parts = partsFor(utcKey(date), hijriCalendar()!)
    if (parts?.year === hijriYear && parts.month === 9 && parts.day === 1) return utcKey(date)
  }
  return null
}

/** Local moon-sighting shift, clamped to -2..+2. */
export function applyShift(start: string, shift: number): string {
  const clamped = Math.max(-2, Math.min(2, Math.trunc(shift || 0)))
  return addDaysKey(start, clamped)
}

/** Actual month length: marked Eid wins, then the stored length, then 30. */
export function seasonMonthLength(season: {
  start: string
  monthLength: 29 | 30 | null
  eidDate: string | null
}): 29 | 30 {
  if (season.monthLength === 29 || season.monthLength === 30) return season.monthLength
  if (season.eidDate) {
    const length = dayDiffKey(season.start, season.eidDate)
    if (length === 29 || length === 30) return length
  }
  // The app never *assumes*, but a display length is needed before Eid is
  // known. 30 is only a provisional display value, never a stored fact.
  return 30
}

/** Ramadan day number for a date key, or null outside the month. */
export function seasonDay(key: string, season: {
  start: string
  monthLength: 29 | 30 | null
  eidDate: string | null
}): number | null {
  const diff = dayDiffKey(season.start, key)
  const day = diff + 1
  return day >= 1 && day <= seasonMonthLength(season) ? day : null
}

/** Eid day key. Once the user marks Eid, that is the truth. */
export function eidKey(season: {
  start: string
  monthLength: 29 | 30 | null
  eidDate: string | null
}): string {
  return season.eidDate ?? addDaysKey(season.start, seasonMonthLength(season))
}

/** The gentle pre-Ramadan window, the active month, or afterwards. */
export function autoWindow(key: string, season: {
  start: string
  monthLength: 29 | 30 | null
  eidDate: string | null
}): AutoWindow {
  if (key < addDaysKey(season.start, -7) || key > eidKey(season)) return 'after'
  if (key < season.start) return 'before'
  return 'active'
}

export function modeActive(
  mode: 'auto' | 'on' | 'off',
  key: string,
  season: { start: string; monthLength: 29 | 30 | null; eidDate: string | null } | null
): boolean {
  if (mode === 'off') return false
  if (mode === 'on') return true
  if (!season) return false
  return autoWindow(key, season) === 'active'
}

/**
 * The night that has begun at a given moment. A Hijri day starts at Maghrib:
 * night 21 begins at Maghrib on the evening of day 20.
 */
export function nightForMoment(now: Date, maghrib: Date, ramadanDay: number): number {
  return now.getTime() >= maghrib.getTime() ? ramadanDay + 1 : ramadanDay
}

/** Gregorian evening on which a given Ramadan night begins. */
export function nightStartKey(start: string, night: number): string {
  return addDaysKey(start, night - 2)
}

export const LAST_TEN_NIGHTS = [21, 22, 23, 24, 25, 26, 27, 28, 29, 30]
export const ODD_NIGHTS = [21, 23, 25, 27, 29]

export function isLastTenNight(night: number): boolean {
  return night >= 21 && night <= 30
}

export function isOddNight(night: number): boolean {
  return ODD_NIGHTS.includes(night)
}

/** Resolve an Eid mark into a stored month length and Eid date. */
export function eidMarkToSeason(
  season: { start: string },
  mark: 'tomorrow' | 'today',
  key: string
): { monthLength: 29 | 30; eidDate: string } {
  const eidDate = mark === 'today' ? key : addDaysKey(key, 1)
  const length = dayDiffKey(season.start, eidDate)
  return { monthLength: (length === 29 ? 29 : 30) as 29 | 30, eidDate }
}
