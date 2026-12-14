import { isDemoMode } from '../../lib/demo'

export interface CalendarEvent {
  uid: string
  start: Date
  end?: Date
  summary: string
  description?: string
  location?: string
  /** Minutes before start for the DISPLAY alarm(s) */
  alarmMinutes?: number | number[]
  /** e.g. FREQ=DAILY */
  rrule?: string
  /** Bump when the same UID is re-imported. */
  sequence?: number
  /** Date-only event (DTSTART;VALUE=DATE). */
  allDay?: boolean
  /**
   * Write DTSTART/DTEND as floating local times (no Z). This matches the
   * phone's own clock; it is never converted between timezones.
   */
  floating?: boolean
}

export function formatUtc(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  )
}

/** Floating local time, e.g. 20261210T180000 — no timezone suffix. */
export function formatFloating(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `T${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  )
}

export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
}

function safeUid(value: string): string {
  return value.replace(/[^A-Za-z0-9._@-]/g, '-')
}

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000)
}

/**
 * RFC 5545 folds content lines longer than 75 octets. Continuation lines
 * begin with a single space; splitting is byte-based so emoji/Devanagari do
 * not get cut mid-codepoint.
 */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder()
  if (encoder.encode(line).length <= 75) return line
  const chunks: string[] = []
  let current = ''
  let bytes = 0
  for (const char of line) {
    const size = encoder.encode(char).length
    if (bytes + size > 75) {
      chunks.push(current)
      current = ` ${char}`
      bytes = 1 + size
    } else {
      current += char
      bytes += size
    }
  }
  chunks.push(current)
  return chunks.join('\r\n')
}

export function formatDateOnly(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`
}

/** Builds a CRLF-delimited, RFC 5545-friendly calendar. */
export function buildIcs(events: CalendarEvent[], calendarName = 'Tarteeb', now: Date = new Date()): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tarteeb//Tarteeb//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`
  ]

  for (const event of events) {
    const end = event.end ?? addMinutes(event.start, 20)
    const stamp = (date: Date) => (event.floating ? formatFloating(date) : formatUtc(date))
    lines.push(
      'BEGIN:VEVENT',
      `UID:${safeUid(event.uid)}`,
      `DTSTAMP:${formatUtc(now)}`
    )
    if (event.allDay) {
      const endDate = new Date(event.start)
      endDate.setDate(endDate.getDate() + 1)
      lines.push(
        `DTSTART;VALUE=DATE:${formatDateOnly(event.start)}`,
        `DTEND;VALUE=DATE:${formatDateOnly(endDate)}`
      )
    } else {
      lines.push(`DTSTART:${stamp(event.start)}`, `DTEND:${stamp(end)}`)
    }
    lines.push(`SUMMARY:${escapeIcsText(event.summary)}`)
    if (event.sequence != null) lines.push(`SEQUENCE:${Math.max(0, Math.round(event.sequence))}`)
    if (event.description) lines.push(`DESCRIPTION:${escapeIcsText(event.description)}`)
    if (event.location) lines.push(`LOCATION:${escapeIcsText(event.location)}`)
    if (event.rrule) lines.push(`RRULE:${event.rrule}`)

    if (event.alarmMinutes != null) {
      const alarms = Array.isArray(event.alarmMinutes) ? event.alarmMinutes : [event.alarmMinutes]
      for (const alarm of alarms) {
        const minutes = Math.max(0, Math.round(alarm))
        lines.push(
          'BEGIN:VALARM',
          'ACTION:DISPLAY',
          `DESCRIPTION:${escapeIcsText(event.summary)}`,
          `TRIGGER:${minutes === 0 ? 'PT0M' : `-PT${minutes}M`}`,
          'END:VALARM'
        )
      }
    }
    lines.push('END:VEVENT')
  }

  lines.push('END:VCALENDAR')
  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`
}

export function downloadIcs(filename: string, content: string): void {
  // In demo, .ics downloads are allowed but labelled as sample.
  if (isDemoMode()) filename = filename.replace(/\.ics$/i, '-sample.ics')
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function slug(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'event'
  )
}
