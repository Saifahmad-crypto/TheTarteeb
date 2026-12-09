import { db } from '../../db/db'
import type { NamazKey, NamazLog, NamazStatus } from '../../types'
import { prayerLogId } from './stats'

export async function setNamazMark(
  date: string,
  prayer: NamazKey,
  status: NamazStatus | null
): Promise<void> {
  const id = prayerLogId(date, prayer)
  if (status == null) {
    await db.namazLogs.delete(id)
    return
  }
  await db.namazLogs.put({
    id,
    date,
    prayer,
    status,
    markedAt: new Date().toISOString()
  })
}

export async function getNamazLogsBetween(start: string, end: string): Promise<NamazLog[]> {
  return db.namazLogs.where('date').between(start, end, true, true).toArray()
}

export async function getAllNamazLogs(): Promise<NamazLog[]> {
  return db.namazLogs.toArray()
}

export async function clearNamazLogs(): Promise<void> {
  await db.namazLogs.clear()
}
