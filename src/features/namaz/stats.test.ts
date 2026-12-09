import { describe, expect, it } from 'vitest'
import type { NamazLog, NamazStatus, PrayerKey } from '../../types'
import {
  countQaza,
  isDayComplete,
  markedPrayersForDay,
  namazStreak,
  namazWeekStats,
  prayerLogId
} from './stats'

const PRAYERS: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']

function log(date: string, prayer: PrayerKey, status: NamazStatus = 'ontime'): NamazLog {
  return { id: prayerLogId(date, prayer), date, prayer, status, markedAt: `${date}T12:00:00.000Z` }
}

function fullDay(date: string, status: NamazStatus = 'ontime'): NamazLog[] {
  return PRAYERS.map((prayer) => log(date, prayer, status))
}

describe('namaz week stats', () => {
  it('counts marks out of 35 and ignores other days', () => {
    const days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']
    const logs = [...fullDay('2026-12-07'), ...fullDay('2026-12-08').slice(0, 3), log('2026-12-01', 'fajr')]
    const stats = namazWeekStats(logs, days, '2026-12-10')

    expect(stats.total).toBe(35)
    expect(stats.marked).toBe(8)
    expect(stats.missed).toBe(27)
    expect(stats.perPrayer.find((entry) => entry.key === 'fajr')?.marked).toBe(2)
    expect(stats.perPrayer.find((entry) => entry.key === 'asr')?.marked).toBe(2)
  })

  it('breaks statuses down and finds the most missed prayer', () => {
    const days = ['2026-12-07', '2026-12-08']
    const logs = [
      log('2026-12-07', 'fajr', 'ontime'),
      log('2026-12-07', 'dhuhr', 'jamaat'),
      log('2026-12-07', 'asr', 'qaza'),
      log('2026-12-08', 'fajr', 'jamaat')
    ]
    const stats = namazWeekStats(logs, days, '2026-12-08')
    expect(stats.ontime).toBe(1)
    expect(stats.jamaat).toBe(2)
    expect(stats.qaza).toBe(1)
    // Maghrib and Isha are both unmarked; the first in prayer order wins.
    expect(stats.mostMissed).toBe('maghrib')
  })

  it('counts qaza across every log', () => {
    const logs = [
      log('2026-12-07', 'fajr', 'qaza'),
      log('2026-12-07', 'asr', 'qaza'),
      log('2026-12-08', 'isha', 'ontime')
    ]
    expect(countQaza(logs)).toBe(2)
    expect(countQaza([])).toBe(0)
  })

  it('marks a day complete only when all five prayers are present', () => {
    expect(isDayComplete(fullDay('2026-12-10'), '2026-12-10')).toBe(true)
    expect(isDayComplete(fullDay('2026-12-10').slice(0, 4), '2026-12-10')).toBe(false)
  })

  it('maps a day to its prayer marks', () => {
    const map = markedPrayersForDay([...fullDay('2026-12-10'), log('2026-12-09', 'fajr')], '2026-12-10')
    expect(map.size).toBe(5)
    expect(map.get('fajr')?.status).toBe('ontime')
  })
})

describe('namaz streak across day boundaries', () => {
  it('counts consecutive complete days ending today', () => {
    const logs = [...fullDay('2026-12-08'), ...fullDay('2026-12-09'), ...fullDay('2026-12-10')]
    expect(namazStreak(logs, '2026-12-10')).toBe(3)
  })

  it('survives an incomplete today by counting from yesterday', () => {
    const logs = [...fullDay('2026-12-08'), ...fullDay('2026-12-09'), log('2026-12-10', 'fajr')]
    expect(namazStreak(logs, '2026-12-10')).toBe(2)
  })

  it('resets after a missed day', () => {
    const logs = [...fullDay('2026-12-07'), ...fullDay('2026-12-09')]
    expect(namazStreak(logs, '2026-12-10')).toBe(1)
  })

  it('handles month and year boundaries', () => {
    const logs = [...fullDay('2026-12-31'), ...fullDay('2027-01-01')]
    expect(namazStreak(logs, '2027-01-01')).toBe(2)
  })

  it('returns zero with no complete days', () => {
    expect(namazStreak([], '2026-12-10')).toBe(0)
    expect(namazStreak([log('2026-12-09', 'fajr')], '2026-12-10')).toBe(0)
  })
})
