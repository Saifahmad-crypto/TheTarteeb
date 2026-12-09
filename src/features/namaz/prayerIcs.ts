import type { NamazSettings } from '../../types'
import { addDays } from '../../lib/dates'
import { buildIcs, downloadIcs, type CalendarEvent } from '../reminders/ics'
import { computeDayPrayers, formatPrayerTime } from './prayer'

export function prayerEventsForRange(
  namaz: NamazSettings,
  startDate: string,
  days = 30
): CalendarEvent[] {
  const events: CalendarEvent[] = []
  for (let offset = 0; offset < days; offset += 1) {
    const date = addDays(startDate, offset)
    const day = computeDayPrayers(date, namaz)
    for (const slot of day.slots) {
      events.push({
        uid: `namaz-${date}-${slot.key}@tarteeb.local`,
        start: slot.time,
        end: new Date(slot.time.getTime() + 20 * 60_000),
        summary: `${slot.label} — ${namaz.locationLabel}`,
        description: `${formatPrayerTime(slot.time, namaz)} · ${namaz.method} · ${
          namaz.madhab === 'hanafi' ? 'Hanafi' : 'Shafi'
        } Asr`,
        location: namaz.locationLabel,
        alarmMinutes: namaz.icsReminderMinutes
      })
    }
  }
  return events
}

export function buildPrayerIcs(namaz: NamazSettings, startDate: string, days = 30, now = new Date()): string {
  return buildIcs(prayerEventsForRange(namaz, startDate, days), `Namaz — ${namaz.locationLabel}`, now)
}

export function downloadPrayerIcs(namaz: NamazSettings, startDate: string, days = 30): void {
  downloadIcs(`tarteeb-namaz-${startDate}.ics`, buildPrayerIcs(namaz, startDate, days))
}
