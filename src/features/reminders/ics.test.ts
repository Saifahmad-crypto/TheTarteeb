import { describe, expect, it } from 'vitest'
import { buildIcs, escapeIcsText, foldIcsLine, formatFloating, formatUtc, slug } from './ics'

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
    expect(ics).toContain('TRIGGER:PT0M')
    expect(ics).toContain('SUMMARY:Reminder: Quran')
  })

  it('supports floating local times and SEQUENCE on re-import', () => {
    const ics = buildIcs(
      [
        {
          uid: '12@tarteeb',
          start: new Date(2026, 11, 11, 10, 0, 0),
          end: new Date(2026, 11, 11, 11, 30, 0),
          summary: 'Physics',
          rrule: 'FREQ=WEEKLY;BYDAY=FR',
          sequence: 4,
          floating: true
        }
      ],
      'Classes',
      new Date('2026-12-09T12:00:00Z')
    )
    expect(ics).toContain('DTSTART:20261211T100000')
    expect(ics).toContain('DTEND:20261211T113000')
    expect(ics).toContain('SEQUENCE:4')
    expect(formatFloating(new Date(2026, 0, 2, 3, 4, 5))).toBe('20260102T030405')
  })

  it('folds long content lines at 75 octets with a leading space', () => {
    const folded = foldIcsLine(`SUMMARY:${'a'.repeat(120)}`)
    expect(folded).toContain('\r\n ')
    for (const line of folded.split('\r\n')) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
    }
  })

  it('omits VALARM when no alarm is requested', () => {
    const ics = buildIcs([{ uid: 'x@tarteeb.local', start: new Date(), summary: 'Test' }])
    expect(ics).not.toContain('BEGIN:VALARM')
  })

  it('slugs filenames safely', () => {
    expect(slug('Physics lab file!')).toBe('physics-lab-file')
    expect(slug('   ')).toBe('event')
  })

  it('emits two alarms for a timed exam', () => {
    const ics = buildIcs(
      [
        {
          uid: 'exam-1@tarteeb.local',
          start: new Date(2026, 11, 15, 10, 0, 0),
          end: new Date(2026, 11, 15, 11, 0, 0),
          summary: 'Chemistry mid-sem',
          location: 'Hall A',
          alarmMinutes: [24 * 60, 60],
          floating: true
        }
      ],
      'Tarteeb exams',
      new Date('2026-12-10T12:00:00Z')
    )
    expect(ics).toContain('DTSTART:20261215T100000')
    expect(ics.match(/BEGIN:VALARM/g)?.length).toBe(2)
    expect(ics).toContain('TRIGGER:-PT1440M')
    expect(ics).toContain('TRIGGER:-PT60M')
  })

  it('writes an all-day exam with DATE values and two alarms', () => {
    const ics = buildIcs(
      [
        {
          uid: 'exam-2@tarteeb.local',
          start: new Date(2026, 11, 20),
          summary: 'Maths end-sem',
          alarmMinutes: [24 * 60, 60],
          allDay: true
        }
      ],
      'Tarteeb exams',
      new Date('2026-12-10T12:00:00Z')
    )
    expect(ics).toContain('DTSTART;VALUE=DATE:20261220')
    expect(ics).toContain('DTEND;VALUE=DATE:20261221')
    expect(ics.match(/BEGIN:VALARM/g)?.length).toBe(2)
    expect(/DTSTART:20261220T/.test(ics)).toBe(false)
  })
})
