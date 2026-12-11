import type { Slot, Subject } from '../../types'
import { dateKey } from '../../lib/dates'

export interface ClassReminderEntry {
  key: string
  slotId: number
  subject: string
  room: string | null
  start: Date
}

function slotStart(slot: Slot, now: Date): Date | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(slot.startTime.trim())
  if (!match) return null
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  start.setHours(Number(match[1]), Number(match[2]), 0, 0)
  return start
}

/**
 * Classes that start inside the reminder window. Only today's slots count;
 * the window is measured from the slot start so a class that already started
 * is never announced late. A zero-minute choice means "at start time" with a
 * one-minute grace window so a 30-second check can still catch it.
 */
export function dueClassReminders(
  slots: Slot[],
  subjects: Subject[],
  minutes: number,
  fired: Set<string>,
  now: Date = new Date()
): ClassReminderEntry[] {
  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]))
  const windowMs = minutes <= 0 ? 60_000 : Math.max(0, Math.round(minutes)) * 60_000
  const entries: ClassReminderEntry[] = []

  for (const slot of slots) {
    if (slot.id == null || slot.weekday !== now.getDay()) continue
    const subject = subjectById.get(slot.subjectId)
    if (!subject) continue
    const start = slotStart(slot, now)
    if (!start) continue
    const diff = start.getTime() - now.getTime()
    if (diff < 0 || diff > windowMs) continue
    const key = `class-${slot.id}:${dateKey(start)}`
    if (fired.has(key)) continue
    entries.push({ key, slotId: slot.id, subject: subject.name, room: slot.room, start })
  }

  return entries.sort((a, b) => a.start.getTime() - b.start.getTime())
}
