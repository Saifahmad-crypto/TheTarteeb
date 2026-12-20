import type { Item } from '../../types'
import { addDays, dateKey, keyToDate, todayKey } from '../../lib/dates'
import i18n from '../../i18n'
import { formatDate, formatTime } from '../../lib/intl'
import { slug, type CalendarEvent } from './ics'

export interface ReminderEntry {
  item: Item
  dueAt: Date
  daily: boolean
  key: string
}

export function habitTimeToday(time: string, now: Date = new Date()): Date | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(time.trim())
  if (!match) return null
  const date = new Date(now)
  date.setHours(Number(match[1]), Number(match[2]), 0, 0)
  return date
}

export function nextHabitOccurrence(time: string, now: Date = new Date()): Date | null {
  const today = habitTimeToday(time, now)
  if (!today) return null
  if (today.getTime() > now.getTime()) return today
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)
  return tomorrow
}

function oneOffDate(item: Item): Date | null {
  if (!item.reminderAt) return null
  const date = new Date(item.reminderAt)
  return Number.isNaN(date.getTime()) ? null : date
}

export function reminderEntries(items: Item[], now: Date = new Date()): ReminderEntry[] {
  const entries: ReminderEntry[] = []
  for (const item of items) {
    if (item.done) continue
    if (item.kind === 'habit') {
      if (!item.reminderTime) continue
      const due = habitTimeToday(item.reminderTime, now)
      if (!due) continue
      entries.push({ item, dueAt: due, daily: true, key: `${item.id}:${dateKey(due)}` })
      continue
    }
    const due = oneOffDate(item)
    if (!due) continue
    entries.push({ item, dueAt: due, daily: false, key: `${item.id}:${item.reminderAt}` })
  }
  return entries.sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime())
}

export interface ReminderBuckets {
  overdue: ReminderEntry[]
  today: ReminderEntry[]
}

export function reminderBuckets(items: Item[], now: Date = new Date()): ReminderBuckets {
  const today = dateKey(now)
  const entries = reminderEntries(items, now)
  return {
    overdue: entries.filter((entry) => entry.dueAt.getTime() <= now.getTime()),
    today: entries.filter(
      (entry) => entry.dueAt.getTime() > now.getTime() && dateKey(entry.dueAt) === today
    )
  }
}

/** Reminders that are due now and have not been toasted yet. */
export function dueReminders(
  items: Item[],
  fired: Set<string>,
  now: Date = new Date(),
  leadMinutes = 0
): ReminderEntry[] {
  const leadMs = Math.max(0, leadMinutes) * 60_000
  return reminderEntries(items, now).filter(
    (entry) => entry.dueAt.getTime() - leadMs <= now.getTime() && !fired.has(entry.key)
  )
}

export function formatReminderWhen(date: Date): string {
  const day = dateKey(date)
  const today = todayKey()
  const time = formatTime(date)
  if (day === today) return i18n.t('dates.reminderToday', { time })
  if (day === addDays(today, 1)) return i18n.t('dates.reminderTomorrow', { time })
  if (day === addDays(today, -1)) return i18n.t('dates.reminderYesterday', { time })
  return `${formatDate(date, { day: 'numeric', month: 'short' })} · ${time}`
}

export function icsEventForReminder(item: Item, alarmMinutes = 10, now: Date = new Date()): CalendarEvent | null {
  if (item.kind === 'habit' && item.reminderTime) {
    const start = nextHabitOccurrence(item.reminderTime, now)
    if (!start) return null
    return {
      uid: `habit-${item.id}@tarteeb.local`,
      start,
      end: new Date(start.getTime() + 10 * 60_000),
      summary: i18n.t('reminders.icsSummary', { title: item.title }),
      description: i18n.t('reminders.icsDescription'),
      alarmMinutes,
      rrule: 'FREQ=DAILY'
    }
  }
  if (!item.reminderAt) return null
  const start = new Date(item.reminderAt)
  if (Number.isNaN(start.getTime())) return null
  return {
    uid: `item-${item.id}-${slug(item.title)}@tarteeb.local`,
    start,
    end: new Date(start.getTime() + 30 * 60_000),
    summary: item.title,
    description: item.note || i18n.t('reminders.icsFallback'),
    alarmMinutes
  }
}

/** Display helper for a habit's daily time. */
export function habitReminderLabel(time: string, format: '12h' | '24h'): string {
  const date = habitTimeToday(time, new Date(2026, 0, 1, 12))
  if (!date) return time
  return formatTime(date, { hour12: format === '12h' })
}

/** Small helper used by migrations / imports. */
export function isValidKey(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  return !Number.isNaN(keyToDate(date).getTime())
}
