import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan'
import type { NamazSettings, PrayerKey } from '../../types'
import { keyToDate } from '../../lib/dates'
import { INTL_LOCALE } from '../../lib/intl'
import i18n from '../../i18n'

export const PRAYERS: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']

export const PRAYER_LABELS: Record<PrayerKey, string> = {
  fajr: 'Fajr',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha'
}

export interface PrayerSlot {
  key: PrayerKey
  label: string
  time: Date
}

export interface DayPrayers {
  date: string
  slots: PrayerSlot[]
  sunrise: Date
  byKey: Record<PrayerKey, Date>
}

const METHOD_FACTORY: Record<string, () => ReturnType<typeof CalculationMethod.Karachi>> = {
  Karachi: CalculationMethod.Karachi,
  MuslimWorldLeague: CalculationMethod.MuslimWorldLeague,
  UmmAlQura: CalculationMethod.UmmAlQura,
  Egyptian: CalculationMethod.Egyptian,
  NorthAmerica: CalculationMethod.NorthAmerica,
  Dubai: CalculationMethod.Dubai,
  Qatar: CalculationMethod.Qatar,
  Kuwait: CalculationMethod.Kuwait,
  Singapore: CalculationMethod.Singapore,
  Turkey: CalculationMethod.Turkey,
  Tehran: CalculationMethod.Tehran,
  MoonsightingCommittee: CalculationMethod.MoonsightingCommittee
}

export function prayerLabel(key: PrayerKey, date: string): string {
  if (key === 'dhuhr' && isFriday(date)) return "Jumu'ah"
  return PRAYER_LABELS[key]
}

export function isFriday(dateKey: string): boolean {
  return keyToDate(dateKey).getDay() === 5
}

/**
 * Pure wrapper around adhan. Times are absolute instants; the selected
 * timezone is only used for display, never for the calculation.
 */
export function computeDayPrayers(dateKey: string, namaz: NamazSettings): DayPrayers {
  const date = keyToDate(dateKey)
  // Noon keeps adhan on the intended calendar date regardless of browser TZ.
  const anchor = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12)
  const coordinates = new Coordinates(namaz.latitude, namaz.longitude)
  const params = (METHOD_FACTORY[namaz.method] ?? CalculationMethod.Karachi)()
  params.madhab = namaz.madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi
  params.adjustments = {
    fajr: namaz.adjustments.fajr,
    sunrise: 0,
    dhuhr: namaz.adjustments.dhuhr,
    asr: namaz.adjustments.asr,
    maghrib: namaz.adjustments.maghrib,
    isha: namaz.adjustments.isha
  }

  const times = new PrayerTimes(coordinates, anchor, params)
  const byKey: Record<PrayerKey, Date> = {
    fajr: times.fajr,
    dhuhr: times.dhuhr,
    asr: times.asr,
    maghrib: times.maghrib,
    isha: times.isha
  }

  return {
    date: dateKey,
    sunrise: times.sunrise,
    byKey,
    slots: PRAYERS.map((key) => ({ key, label: prayerLabel(key, dateKey), time: byKey[key] }))
  }
}

export function formatPrayerTime(date: Date, namaz: NamazSettings): string {
  try {
    return new Intl.DateTimeFormat(INTL_LOCALE, {
      hour: namaz.timeFormat === '24h' ? '2-digit' : 'numeric',
      minute: '2-digit',
      hour12: namaz.timeFormat === '12h',
      timeZone: namaz.timezone
    }).format(date)
  } catch {
    return new Intl.DateTimeFormat(INTL_LOCALE, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: namaz.timeFormat === '12h'
    }).format(date)
  }
}

export function formatGregorianDate(dateKey: string, timezone: string): string {
  const noon = new Date(`${dateKey}T12:00:00Z`)
  try {
    return new Intl.DateTimeFormat(INTL_LOCALE, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: timezone
    }).format(noon)
  } catch {
    return new Intl.DateTimeFormat(INTL_LOCALE, { weekday: 'long', day: 'numeric', month: 'long' }).format(noon)
  }
}

/** Hijri date via the Umm al-Qura calendar, with a safe fallback. */
export function formatHijriDate(dateKey: string): string | null {
  const noon = new Date(`${dateKey}T12:00:00Z`)
  try {
    const formatted = new Intl.DateTimeFormat(`${INTL_LOCALE}-u-ca-islamic-umalqura`, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC'
    }).format(noon)
    return /AH|Hijri/i.test(formatted) ? formatted : `${formatted} AH`
  } catch {
    return null
  }
}

export function findNextPrayer(day: DayPrayers, now: Date): PrayerSlot | null {
  return day.slots.find((slot) => slot.time.getTime() > now.getTime()) ?? null
}

/** Last prayer whose time has started. Null before Fajr. */
export function findCurrentPrayer(day: DayPrayers, now: Date): PrayerSlot | null {
  let current: PrayerSlot | null = null
  for (const slot of day.slots) {
    if (slot.time.getTime() <= now.getTime()) current = slot
  }
  return current
}

export function findLatestStartedPrayer(day: DayPrayers, now: Date): PrayerSlot | null {
  return findCurrentPrayer(day, now)
}

export interface NextPrayerInfo {
  slot: PrayerSlot
  at: Date
  inMs: number
}

/** Next prayer, rolling into tomorrow's Fajr after Isha. */
export function nextPrayerInfo(day: DayPrayers, tomorrow: DayPrayers | null, now: Date): NextPrayerInfo | null {
  const todayNext = findNextPrayer(day, now)
  if (todayNext) {
    return { slot: todayNext, at: todayNext.time, inMs: todayNext.time.getTime() - now.getTime() }
  }
  if (!tomorrow) return null
  const fajr = tomorrow.slots[0]
  return { slot: fajr, at: fajr.time, inMs: fajr.time.getTime() - now.getTime() }
}

export function countdownLabel(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return i18n.t('common.now')
  const totalMinutes = Math.ceil(ms / 60_000)
  if (totalMinutes < 1) return '<1m'
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours === 0) return `${minutes}m`
  return `${hours}h ${minutes}m`
}

/** Is the previous day's Isha still markable? (Before today's Fajr.) */
export function isBeforeFajr(day: DayPrayers, now: Date): boolean {
  return now.getTime() < day.byKey.fajr.getTime()
}
