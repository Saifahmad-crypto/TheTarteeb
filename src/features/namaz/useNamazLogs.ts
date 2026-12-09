import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import { todayKey } from '../../lib/dates'
import type { NamazLog } from '../../types'
import { namazWeekStats, type NamazWeekStats } from './stats'

export function useNamazLogsRange(start: string, end: string): NamazLog[] | undefined {
  return useLiveQuery(() => db.namazLogs.where('date').between(start, end, true, true).toArray(), [start, end])
}

export function useNamazAllLogs(): NamazLog[] | undefined {
  return useLiveQuery(() => db.namazLogs.toArray(), [])
}

export function useNamazWeek(days: string[], today: string = todayKey()): NamazWeekStats | undefined {
  const logs = useNamazAllLogs()
  return useMemo(() => {
    if (logs === undefined) return undefined
    return namazWeekStats(logs, days, today)
  }, [logs, days, today])
}
