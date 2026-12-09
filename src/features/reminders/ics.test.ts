import { describe, expect, it } from 'vitest'
import { buildIcs, escapeIcsText, formatUtc, slug } from './ics'

describe('ICS formatting', () => {
  it('formats UTC timestamps correctly', () => {
    expect(formatUtc(new Date('2026-12-10T05:30:00Z'))).toBe('20261210T053000Z')
    expect(formatUtc(new Date('2027-01-01T00:00:00Z'))).toBe('20270101T000000Z')
  })

  it('escapes backslashes, newlines, commas and semicolons', () => {
    expect(escapeIcsText('Fajr, 5:30; a\\b\nnext')).toBe('Fajr\\, 5:30\\; a\\\\b\\nnext')
  })

  it('builds CRLF-delimited events with UID, DTSTAMP and a display alarm', () => {
    const ics = buildIcs(
      [
        {
          uid: 'namaz-2026-12-10-fajr@tarteeb.local',
          start: new Date('2026-12-10T05:30:00Z'),
          end: new Date('2026-12-10T05:50:00Z'),
          summary: 'Fajr — Patna, Bihar',
          description: 'Patna, Bihar',
          location: 'Patna, Bihar',
          alarmMinutes: 10
        }
      ],
      'Namaz',
      new Date('2026-12-09T18:00:00Z')
    )

    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    // Every line ends with CRLF; no bare LF.
    expect(/(?<!\r)\n/.test(ics)).toBe(false)
    expect(ics).toContain('UID:namaz-2026-12-10-fajr@tarteeb.local')
    expect(ics).toContain('DTSTAMP:20261209T180000Z')
    expect(ics).toContain('DTSTART:20261210T053000Z')
    expect(ics).toContain('DTEND:20261210T055000Z')
    expect(ics).toContain('SUMMARY:Fajr — Patna\\, Bihar')
    expect(ics).toContain('BEGIN:VALARM')
    expect(ics).toContain('TRIGGER:-PT10M')
    expect(ics).toContain('END:VALARM')
    expect(ics).toContain('X-WR-CALNAME:Namaz')
  })

  it('supports daily recurrence and configurable alarm minutes', () => {
    const ics = buildIcs(
      [
        {
          uid: 'habit-1@tarteeb.local',
          start: new Date('2026-12-10T03:30:00Z'),
          summary: 'Reminder: Quran',
          rrule: 'FREQ=DAILY',
          alarmMinutes: 0
        }
      ],
      'Tarteeb reminder',
      new Date('2026-12-09T12:00:00Z')
    )
    expect(ics).toContain('RRULE:FREQ=DAILY')
    expect(ics).toContain('TRIGGER:-PT0M')
    expect(ics).toContain('SUMMARY:Reminder: Quran')
  })

  it('omits VALARM when no alarm is requested', () => {
    const ics = buildIcs([{ uid: 'x@tarteeb.local', start: new Date(), summary: 'Test' }])
    expect(ics).not.toContain('BEGIN:VALARM')
  })

  it('slugs filenames safely', () => {
    expect(slug('Physics lab file!')).toBe('physics-lab-file')
    expect(slug('   ')).toBe('event')
  })
})
