export interface CalendarEvent {
  uid: string
  start: Date
  end?: Date
  summary: string
  description?: string
  location?: string
  /** Minutes before start for the DISPLAY alarm */
  alarmMinutes?: number
  /** e.g. FREQ=DAILY */
  rrule?: string
}

export function formatUtc(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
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

/** Builds a CRLF-delimited, RFC 5545-friendly calendar. Times are UTC. */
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
    lines.push(
      'BEGIN:VEVENT',
      `UID:${safeUid(event.uid)}`,
      `DTSTAMP:${formatUtc(now)}`,
      `DTSTART:${formatUtc(event.start)}`,
      `DTEND:${formatUtc(end)}`,
      `SUMMARY:${escapeIcsText(event.summary)}`
    )
    if (event.description) lines.push(`DESCRIPTION:${escapeIcsText(event.description)}`)
    if (event.location) lines.push(`LOCATION:${escapeIcsText(event.location)}`)
    if (event.rrule) lines.push(`RRULE:${event.rrule}`)

    if (event.alarmMinutes != null) {
      lines.push(
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeIcsText(event.summary)}`,
        `TRIGGER:-PT${Math.max(0, Math.round(event.alarmMinutes))}M`,
        'END:VALARM'
      )
    }
    lines.push('END:VEVENT')
  }

  lines.push('END:VCALENDAR')
  return `${lines.join('\r\n')}\r\n`
}

export function downloadIcs(filename: string, content: string): void {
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
