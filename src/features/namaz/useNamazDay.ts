import { useEffect, useMemo, useState } from 'react'
import { useSettings } from '../../hooks/useSettings'
import { addDays, todayKey } from '../../lib/dates'
import {
  computeDayPrayers,
  findCurrentPrayer,
  isBeforeFajr,
  nextPrayerInfo,
  type DayPrayers,
  type NextPrayerInfo,
  type PrayerSlot
} from './prayer'

function msUntilMidnight(now: Date): number {
  const next = new Date(now)
  next.setHours(24, 0, 1, 0)
  return Math.max(1000, next.getTime() - now.getTime())
}

/** Updates only when the local calendar day changes. */
export function useDayKey(): string {
  const [day, setDay] = useState(todayKey)
  useEffect(() => {
    const timer = window.setTimeout(() => setDay(todayKey()), msUntilMidnight(new Date()))
    return () => window.clearTimeout(timer)
  }, [day])
  return day
}

export interface NamazDayState {
  dayKey: string
  yesterdayKey: string
  today: DayPrayers
  tomorrow: DayPrayers
  yesterday: DayPrayers
  now: Date
  next: NextPrayerInfo | null
  current: PrayerSlot | null
  beforeFajr: boolean
}

/** Prayer times for today/tomorrow/yesterday, recomputed once per day or settings change. */
export function useNamazDay(): NamazDayState {
  const { settings } = useSettings()
  const dayKey = useDayKey()
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    setNow(new Date())
    const interval = window.setInterval(() => setNow(new Date()), 30_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') setNow(new Date())
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [dayKey])

  const namaz = settings.namaz
  const yesterdayKey = addDays(dayKey, -1)
  const tomorrowKey = addDays(dayKey, 1)

  const today = useMemo(() => computeDayPrayers(dayKey, namaz), [dayKey, namaz])
  const tomorrow = useMemo(() => computeDayPrayers(tomorrowKey, namaz), [tomorrowKey, namaz])
  const yesterday = useMemo(() => computeDayPrayers(yesterdayKey, namaz), [yesterdayKey, namaz])

  const next = useMemo(() => nextPrayerInfo(today, tomorrow, now), [today, tomorrow, now])
  const current = useMemo(() => findCurrentPrayer(today, now), [today, now])
  const beforeFajr = useMemo(() => isBeforeFajr(today, now), [today, now])

  return {
    dayKey,
    yesterdayKey,
    today,
    tomorrow,
    yesterday,
    now,
    next,
    current,
    beforeFajr
  }
}
