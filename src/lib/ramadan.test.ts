import { describe, expect, it } from 'vitest'
import type { NamazSettings, RamadanSeason, RamadanSettings } from '../types'
import {
  addDaysKey,
  applyShift,
  autoWindow,
  dayDiffKey,
  eidKey,
  eidMarkToSeason,
  estimateRamadanStart,
  hijriParts,
  isLastTenNight,
  isOddNight,
  modeActive,
  nightForMoment,
  nightStartKey,
  seasonDay
} from './ramadanDates'
import { buildQuranPlan, ceilDiv } from './ramadanPlan'
import { nextRamadanMoment, ramadanTimesForDay } from './ramadanTimes'
import { buildRamadanIcs, ramadanEvents } from './ramadanIcs'
import { DEFAULT_RAMADAN_SETTINGS } from './settings'

const NAMAZ: NamazSettings = {
  locationMode: 'city',
  cityId: 'patna',
  locationLabel: 'Patna, Bihar',
  latitude: 25.5941,
  longitude: 85.1376,
  timezone: 'Asia/Kolkata',
  method: 'Karachi',
  madhab: 'hanafi',
  adjustments: { fajr: 2, dhuhr: 0, asr: 0, maghrib: 1, isha: 0 },
  timeFormat: '12h',
  showExtras: false,
  autoPauseFocus: false,
  includeInSummary: false,
  icsReminderMinutes: 10
}

const SEASON: RamadanSeason = {
  id: '1448',
  estimatedStart: '2027-02-08',
  start: '2027-02-08',
  shift: 0,
  manualStart: null,
  monthLength: null,
  eidDate: null,
  eidMark: null,
  setupDone: true,
  summary: null,
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z'
}

const LABELS = {
  sehriEnd: 'Sehri ends',
  iftar: 'Iftar',
  taraweeh: 'Taraweeh',
  note: 'When the app is closed, only your calendar app can remind you.',
  location: 'Patna, Bihar'
}

describe('ramadanDates', () => {
  it('estimates 1 Ramadan 1448 from the Hijri calendar', () => {
    expect(estimateRamadanStart(1448)).toBe('2027-02-08')
    expect(estimateRamadanStart(1447)).toBe('2026-02-18')
    const parts = hijriParts('2027-02-08')
    expect(parts?.month).toBe(9)
    expect(parts?.day).toBe(1)
  })

  it('applies the local moon-sighting shift clamped to -2..+2', () => {
    expect(applyShift('2027-02-08', -1)).toBe('2027-02-07')
    expect(applyShift('2027-02-08', 5)).toBe('2027-02-10')
    expect(applyShift('2027-02-08', -9)).toBe('2027-02-06')
    expect(dayDiffKey('2027-02-08', '2027-02-07')).toBe(-1)
    expect(addDaysKey('2027-02-28', 1)).toBe('2027-03-01')
  })

  it('maps dates to Ramadan day numbers and never assumes beyond the month', () => {
    expect(seasonDay('2027-02-08', SEASON)).toBe(1)
    expect(seasonDay('2027-02-09', SEASON)).toBe(2)
    expect(seasonDay('2027-02-07', SEASON)).toBeNull()
    expect(seasonDay('2027-03-09', SEASON)).toBe(30)
    expect(seasonDay('2027-03-10', SEASON)).toBeNull()
  })

  it('handles 29 and 30 day months once Eid is marked', () => {
    const shifted = { ...SEASON, start: '2027-02-07' }
    const marked29 = eidMarkToSeason(shifted, 'today', '2027-03-08')
    expect(marked29).toEqual({ monthLength: 29, eidDate: '2027-03-08' })
    expect(seasonDay('2027-03-07', { ...shifted, monthLength: 29, eidDate: '2027-03-08' })).toBe(29)
    expect(seasonDay('2027-03-08', { ...shifted, monthLength: 29, eidDate: '2027-03-08' })).toBeNull()
    expect(eidKey({ ...shifted, monthLength: 29, eidDate: '2027-03-08' })).toBe('2027-03-08')
    const marked30 = eidMarkToSeason(shifted, 'tomorrow', '2027-03-08')
    expect(marked30).toEqual({ monthLength: 30, eidDate: '2027-03-09' })
  })

  it('computes the auto-mode window: 7 days before through Eid day', () => {
    expect(autoWindow('2027-01-31', SEASON)).toBe('after')
    expect(autoWindow('2027-02-01', SEASON)).toBe('before')
    expect(autoWindow('2027-02-08', SEASON)).toBe('active')
    expect(autoWindow('2027-03-09', SEASON)).toBe('active')
    expect(autoWindow('2027-03-10', SEASON)).toBe('active')
    expect(autoWindow('2027-03-11', SEASON)).toBe('after')
    expect(modeActive('auto', '2027-02-08', SEASON)).toBe(true)
    expect(modeActive('auto', '2027-02-01', SEASON)).toBe(false)
    expect(modeActive('off', '2027-02-08', SEASON)).toBe(false)
    expect(modeActive('on', '2027-06-01', SEASON)).toBe(true)
  })

  it('applies the night rule: night 21 begins at Maghrib on day 20', () => {
    const maghrib = new Date(2027, 1, 27, 18, 0, 0)
    const before = new Date(2027, 1, 27, 17, 0, 0)
    const after = new Date(2027, 1, 27, 19, 0, 0)
    expect(nightForMoment(before, maghrib, 20)).toBe(20)
    expect(nightForMoment(after, maghrib, 20)).toBe(21)
    expect(nightStartKey(SEASON.start, 21)).toBe('2027-02-27')
    expect(nightStartKey(SEASON.start, 22)).toBe('2027-02-28')
    expect(isLastTenNight(21)).toBe(true)
    expect(isLastTenNight(20)).toBe(false)
    expect(isOddNight(21)).toBe(true)
    expect(isOddNight(23)).toBe(true)
    expect(isOddNight(22)).toBe(false)
    expect(isOddNight(29)).toBe(true)
  })
})

describe('ramadanPlan', () => {
  it('rounds pages per day up for a finish-in-N-days target', () => {
    expect(ceilDiv(604, 30)).toBe(21)
    const plan = buildQuranPlan({
      totalPages: 604,
      monthDays: 30,
      targetMode: 'days',
      targetDays: 30,
      pagesPerDay: 20,
      pagesRead: 0,
      daysElapsed: 0
    })
    expect(plan.dailyTarget).toBe(21)
    expect(plan.remainingDailyTarget).toBe(21)
    expect(plan.status).toBe('onTrack')
  })

  it('reports on track, behind and complete neutrally', () => {
    const behind = buildQuranPlan({
      totalPages: 604,
      monthDays: 30,
      targetMode: 'days',
      targetDays: 30,
      pagesPerDay: 20,
      pagesRead: 30,
      daysElapsed: 3
    })
    expect(behind.expected).toBe(63)
    expect(behind.status).toBe('behind')
    expect(behind.behindPages).toBe(33)
    expect(behind.remainingDailyTarget).toBe(22)

    const done = buildQuranPlan({
      totalPages: 604,
      monthDays: 30,
      targetMode: 'days',
      targetDays: 30,
      pagesPerDay: 20,
      pagesRead: 604,
      daysElapsed: 28
    })
    expect(done.status).toBe('complete')
    expect(done.remainingDailyTarget).toBe(0)
    expect(done.remainingPages).toBe(0)
  })

  it('handles pages-per-day targets, finishing early and mid-month changes', () => {
    const pagesMode = buildQuranPlan({
      totalPages: 604,
      monthDays: 29,
      targetMode: 'pages',
      targetDays: 30,
      pagesPerDay: 10,
      pagesRead: 100,
      daysElapsed: 5
    })
    expect(pagesMode.dailyTarget).toBe(10)
    expect(pagesMode.status).toBe('ahead')
    expect(pagesMode.daysLeft).toBe(24)

    // Target changed mid-month: remaining target recomputes from days left.
    const changed = buildQuranPlan({
      totalPages: 604,
      monthDays: 30,
      targetMode: 'days',
      targetDays: 15,
      pagesPerDay: 20,
      pagesRead: 100,
      daysElapsed: 10
    })
    expect(changed.remainingDailyTarget).toBe(26)
  })
})

describe('ramadanTimes timing', () => {
  it('derives sehri end from Fajr minus margin and iftar from Maghrib plus adjustment', () => {
    const day = ramadanTimesForDay('2027-02-08', NAMAZ, { sehriMarginMin: 10, iftarAdjustMin: 2 })
    expect(day.sehriEnd.getTime()).toBe(day.fajr.getTime() - 10 * 60_000)
    expect(day.iftar.getTime()).toBe(day.maghrib.getTime() + 2 * 60_000)
    expect(day.taraweeh.getTime()).toBeGreaterThan(day.iftar.getTime())
  })

  it('finds the next of sehri, iftar and taraweeh', () => {
    const day = ramadanTimesForDay('2027-02-08', NAMAZ, { sehriMarginMin: 10, iftarAdjustMin: 0 })
    const early = new Date(day.sehriEnd.getTime() - 60_000)
    expect(nextRamadanMoment(day, early).kind).toBe('sehri')
    const midday = new Date(day.sehriEnd.getTime() + 3_600_000)
    expect(nextRamadanMoment(day, midday).kind).toBe('iftar')
    const evening = new Date(day.iftar.getTime() + 3_600_000)
    expect(nextRamadanMoment(day, evening).kind).toBe('taraweeh')
    const late = new Date(day.taraweeh.getTime() + 3_600_000)
    expect(nextRamadanMoment(day, late).kind).toBe('done')
  })
})

describe('ramadanIcs', () => {
  const baseSettings: RamadanSettings = { ...DEFAULT_RAMADAN_SETTINGS, taraweehInIcs: false }
  const withTaraweeh: RamadanSettings = { ...DEFAULT_RAMADAN_SETTINGS, taraweehInIcs: true }

  it('creates two floating events per day with VALARMs and stable UIDs', () => {
    const events = ramadanEvents(SEASON, NAMAZ, baseSettings, LABELS)
    expect(events).toHaveLength(60)
    const first = events[0]
    expect(first.uid).toBe('ramadan-1448-2027-02-08-sehri@tarteeb.local')
    expect(first.floating).toBe(true)
    expect(first.alarmMinutes).toBe(30)
    const iftar = events[1]
    expect(iftar.uid).toBe('ramadan-1448-2027-02-08-iftar@tarteeb.local')
    expect(iftar.alarmMinutes).toBe(10)
    // Sehri end uses the margin setting (Fajr - 10min).
    const day = ramadanTimesForDay('2027-02-08', NAMAZ, baseSettings)
    expect(first.start.getTime()).toBe(day.sehriEnd.getTime())
  })

  it('includes Taraweeh only when the setting asks for it', () => {
    expect(ramadanEvents(SEASON, NAMAZ, withTaraweeh, LABELS)).toHaveLength(90)
  })

  it('builds valid CRLF calendar text with alarms and the honest note', () => {
    const ics = buildRamadanIcs(SEASON, NAMAZ, baseSettings, LABELS, new Date('2027-01-01T00:00:00Z'))
    expect(ics.startsWith('BEGIN:VCALENDAR')).toBe(true)
    expect(ics).toContain('BEGIN:VALARM')
    expect(ics).toContain('-PT30M')
    expect(ics).toContain('-PT10M')
    expect(ics).toContain('ramadan-1448-2027-03-09-iftar@tarteeb.local')
    expect(ics).toContain('only your calendar app can remind you')
    expect(ics).not.toMatch(/DTSTART:\d{8}T\d{6}Z/)
    expect(ics.split('\r\n').length).toBeGreaterThan(100)
    // Floating times carry no Z suffix.
    expect(ics).toMatch(/DTSTART:\d{8}T\d{6}\r\n/)
  })
})
