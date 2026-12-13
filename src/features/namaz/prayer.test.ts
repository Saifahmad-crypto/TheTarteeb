import { describe, expect, it } from 'vitest'
import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan'
import type { NamazSettings } from '../../types'
import { computeDayPrayers, formatHijriDate, formatPrayerTime, prayerLabel } from './prayer'

const NAMAZ: NamazSettings = {
  locationMode: 'city',
  cityId: 'patna',
  locationLabel: 'Patna, Bihar',
  latitude: 25.5941,
  longitude: 85.1376,
  timezone: 'Asia/Kolkata',
  method: 'Karachi',
  madhab: 'hanafi',
  adjustments: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  timeFormat: '12h',
  showExtras: false,
  autoPauseFocus: false,
  includeInSummary: false,
  icsReminderMinutes: 10
}

function adhanReference(namaz: NamazSettings, dateKey: string): PrayerTimes {
  const [year, month, day] = dateKey.split('-').map(Number)
  const anchor = new Date(year, month - 1, day, 12)
  const params = CalculationMethod.Karachi()
  params.madhab = Madhab.Hanafi
  params.adjustments = { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 }
  return new PrayerTimes(new Coordinates(namaz.latitude, namaz.longitude), anchor, params)
}

describe('prayer wrapper', () => {
  it('matches adhan for a known city and date', () => {
    const day = computeDayPrayers('2026-12-10', NAMAZ)
    const reference = adhanReference(NAMAZ, '2026-12-10')

    expect(day.byKey.fajr.getTime()).toBe(reference.fajr.getTime())
    expect(day.byKey.dhuhr.getTime()).toBe(reference.dhuhr.getTime())
    expect(day.byKey.asr.getTime()).toBe(reference.asr.getTime())
    expect(day.byKey.maghrib.getTime()).toBe(reference.maghrib.getTime())
    expect(day.byKey.isha.getTime()).toBe(reference.isha.getTime())
    expect(day.sunrise.getTime()).toBe(reference.sunrise.getTime())
  })

  it('keeps prayer times in order and inside the calendar day', () => {
    const day = computeDayPrayers('2026-12-10', NAMAZ)
    const times = day.slots.map((slot) => slot.time.getTime())
    expect(times).toEqual([...times].sort((a, b) => a - b))
    expect(day.slots).toHaveLength(5)
    // Calendar day in the prayer's own timezone (Fajr is still the previous
    // day in UTC, so a local-timezone getDate() would be machine-dependent).
    const fajrDay = new Intl.DateTimeFormat('en-CA', {
      timeZone: NAMAZ.timezone,
      day: '2-digit'
    }).format(day.byKey.fajr)
    expect(Number(fajrDay)).toBe(10)
  })

  it('applies the per-prayer adjustment in whole minutes', () => {
    const base = computeDayPrayers('2026-12-10', NAMAZ)
    const shifted = computeDayPrayers('2026-12-10', {
      ...NAMAZ,
      adjustments: { fajr: -3, dhuhr: 5, asr: 0, maghrib: 2, isha: -1 }
    })
    expect(shifted.byKey.fajr.getTime() - base.byKey.fajr.getTime()).toBe(-3 * 60_000)
    expect(shifted.byKey.dhuhr.getTime() - base.byKey.dhuhr.getTime()).toBe(5 * 60_000)
    expect(shifted.byKey.maghrib.getTime() - base.byKey.maghrib.getTime()).toBe(2 * 60_000)
  })

  it('labels Friday Dhuhr as Jumu\u2019ah', () => {
    // 2026-12-11 is a Friday.
    expect(prayerLabel('dhuhr', '2026-12-11')).toBe("Jumu'ah")
    expect(prayerLabel('dhuhr', '2026-12-10')).toBe('Dhuhr')
  })

  it('formats times in the selected timezone', () => {
    const instant = new Date('2026-12-10T00:00:00Z')
    expect(formatPrayerTime(instant, { ...NAMAZ, timeFormat: '24h' })).toBe('05:30')
    expect(formatPrayerTime(instant, { ...NAMAZ, timeFormat: '12h' })).toBe('5:30 am')
  })

  it('falls back safely when the Hijri calendar is unavailable', () => {
    const value = formatHijriDate('2026-12-10')
    expect(value === null || typeof value === 'string').toBe(true)
  })
})
