import type { AcademicsReminderSettings, Slot, Subject } from '../../types'
import i18n from '../../i18n'
import { buildIcs, type CalendarEvent } from '../reminders/ics'

const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const

/** 0 = Sunday ... 6 = Saturday. */
export function byDay(weekday: number): string {
  return BYDAY[Math.max(0, Math.min(6, Math.round(weekday)))]
}

export function byDayList(days: number[]): string {
  return [...new Set(days)]
    .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)
    .sort((a, b) => a - b)
    .map(byDay)
    .join(',')
}

/** Next local date (midnight) whose weekday is in `days`. */
export function nextWeekdayDate(days: number[], now: Date = new Date()): Date {
  const allowed = [...new Set(days)].filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)
  const list = allowed.length > 0 ? allowed : [1, 2, 3, 4, 5, 6]
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  for (let offset = 0; offset < 7; offset += 1) {
    if (list.includes(date.getDay())) return date
    date.setDate(date.getDate() + 1)
  }
  return date
}

function atTime(date: Date, time: string): Date {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time)
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  if (!match) return result
  result.setHours(Number(match[1]), Number(match[2]), 0, 0)
  return result
}

function atSlotTime(date: Date, time: string): Date {
  return atTime(date, time)
}

function untilRule(until: string | null): string {
  if (!until || !/^\d{4}-\d{2}-\d{2}$/.test(until)) return ''
  return `;UNTIL=${until.replace(/-/g, '')}T235959`
}

export function dailyAttendanceEvents(
  reminders: Pick<AcademicsReminderSettings, 'dailyTime' | 'dailyDays'>,
  now: Date = new Date()
): CalendarEvent[] {
  const days = reminders.dailyDays.length > 0 ? reminders.dailyDays : [1, 2, 3, 4, 5, 6]
  const start = atTime(nextWeekdayDate(days, now), reminders.dailyTime)
  return [
    {
      uid: 'attendance-daily@tarteeb',
      start,
      end: new Date(start.getTime() + 15 * 60_000),
      summary: i18n.t('academics.reminders.dailyEventTitle'),
      description: i18n.t('academics.reminders.dailyEventDescription'),
      rrule: `FREQ=WEEKLY;BYDAY=${byDayList(days)}`,
      alarmMinutes: 0,
      floating: true,
      sequence: 0
    }
  ]
}

export function classReminderEvents(
  slots: Slot[],
  subjects: Subject[],
  reminders: Pick<AcademicsReminderSettings, 'classMinutes' | 'classUntil' | 'sequence'>,
  now: Date = new Date()
): CalendarEvent[] {
  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]))
  const events: CalendarEvent[] = []
  for (const slot of slots) {
    if (slot.id == null) continue
    const subject = subjectById.get(slot.subjectId)
    if (!subject) continue
    const start = atSlotTime(nextWeekdayDate([slot.weekday], now), slot.startTime)
    const end = atSlotTime(start, slot.endTime)
    const safeEnd = end.getTime() <= start.getTime() ? new Date(start.getTime() + 60 * 60_000) : end
    events.push({
      uid: `${slot.id}@tarteeb`,
      start,
      end: safeEnd,
      summary: subject.name,
      description: subject.code || subject.name,
      location: slot.room ?? undefined,
      rrule: `FREQ=WEEKLY;BYDAY=${byDay(slot.weekday)}${untilRule(reminders.classUntil)}`,
      alarmMinutes: reminders.classMinutes,
      floating: true,
      sequence: reminders.sequence
    })
  }
  return events.sort((a, b) => a.start.getTime() - b.start.getTime())
}

export function buildDailyAttendanceIcs(reminders: AcademicsReminderSettings, now = new Date()): string {
  return buildIcs(dailyAttendanceEvents(reminders, now), i18n.t('academics.reminders.dailyCalendarName'), now)
}

export function buildClassRemindersIcs(
  slots: Slot[],
  subjects: Subject[],
  reminders: AcademicsReminderSettings,
  now = new Date()
): string {
  return buildIcs(classReminderEvents(slots, subjects, reminders, now), i18n.t('academics.reminders.classCalendarName'), now)
}
