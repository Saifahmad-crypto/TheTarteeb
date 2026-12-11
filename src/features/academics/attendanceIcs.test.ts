import { describe, expect, it } from 'vitest'
import type { AcademicsReminderSettings, Slot, Subject } from '../../types'
import i18n from '../../i18n'
import {
  buildClassRemindersIcs,
  buildDailyAttendanceIcs,
  byDay,
  byDayList,
  classReminderEvents,
  dailyAttendanceEvents,
  nextWeekdayDate
} from './attendanceIcs'

const REMINDERS: AcademicsReminderSettings = {
  dailyTime: '18:00',
  dailyDays: [1, 2, 3, 4, 5, 6],
  classMinutes: 10,
  classUntil: null,
  sequence: 3
}

const SUBJECT: Subject = {
  id: 7,
  semesterId: 1,
  name: 'Physics',
  code: 'PHY101',
  type: 'theory',
  credits: 4,
  teacher: null,
  color: '#000',
  archived: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  attendanceTarget: null,
  manualAttended: 0,
  manualTotal: 0,
  grade: null
}

const SLOT: Slot = {
  id: 12,
  semesterId: 1,
  subjectId: 7,
  weekday: 5,
  startTime: '10:00',
  endTime: '11:30',
  room: 'Lab 2'
}

// Friday, 11 December 2026, 09:00 local time.
const NOW = new Date(2026, 11, 11, 9, 0, 0)

describe('attendance calendar', () => {
  it('maps weekdays to RFC 5545 BYDAY tokens', () => {
    expect(byDay(0)).toBe('SU')
    expect(byDay(1)).toBe('MO')
    expect(byDay(6)).toBe('SA')
    expect(byDayList([6, 1, 1, 3])).toBe('MO,WE,SA')
  })

  it('finds the next date that is in the selected weekdays', () => {
    expect(nextWeekdayDate([1], NOW).getDay()).toBe(1)
    expect(nextWeekdayDate([5], NOW).getDay()).toBe(5)
  })

  it('builds one weekly floating daily event with an alarm at start', () => {
    const events = dailyAttendanceEvents(REMINDERS, NOW)
    expect(events).toHaveLength(1)
    expect(events[0].rrule).toBe('FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR,SA')
    expect(events[0].alarmMinutes).toBe(0)
    expect(events[0].floating).toBe(true)

    const ics = buildDailyAttendanceIcs(REMINDERS, NOW)
    expect(ics).toContain('SUMMARY:' + i18n.t('academics.reminders.dailyEventTitle'))
    expect(ics).toContain('DTSTART:20261211T180000')
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR,SA')
    expect(ics).toContain('TRIGGER:PT0M')
    expect(ics).toContain('UID:attendance-daily@tarteeb')
  })

  it('builds one stable weekly event per timetable slot with room and sequence', () => {
    const ics = buildClassRemindersIcs([SLOT], [SUBJECT], REMINDERS, NOW)
    expect(ics).toContain('UID:12@tarteeb')
    expect(ics).toContain('SEQUENCE:3')
    expect(ics).toContain('DTSTART:20261211T100000')
    expect(ics).toContain('DTEND:20261211T113000')
    expect(ics).toContain('SUMMARY:Physics')
    expect(ics).toContain('LOCATION:Lab 2')
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=FR')
    expect(ics).toContain('TRIGGER:-PT10M')
  })

  it('adds an UNTIL date to the weekly rule when one is chosen', () => {
    const events = classReminderEvents([SLOT], [SUBJECT], { ...REMINDERS, classUntil: '2027-03-31' }, NOW)
    expect(events[0].rrule).toBe('FREQ=WEEKLY;BYDAY=FR;UNTIL=20270331T235959')
  })

  it('escapes and folds long summaries at 75 octets', () => {
    const longSubject: Subject = {
      ...SUBJECT,
      name: 'Physics, Advanced; Lab with a very long name that will need folding at seventy five octets for sure'
    }
    const ics = buildClassRemindersIcs([SLOT], [longSubject], REMINDERS, NOW)
    expect(/(?<!\r)\n/.test(ics)).toBe(false)
    expect(ics).toContain('\r\n ')
    expect(ics).toContain('PHY101')
  })
})
