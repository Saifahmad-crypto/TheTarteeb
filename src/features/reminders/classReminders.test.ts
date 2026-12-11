import { describe, expect, it } from 'vitest'
import type { Slot, Subject } from '../../types'
import { dueClassReminders } from './classReminders'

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

// Friday, 11 December 2026.
const now = (hour: number, minute: number) => new Date(2026, 11, 11, hour, minute, 0)

describe('in-app class reminders', () => {
  it('fires inside the reminder window', () => {
    const due = dueClassReminders([SLOT], [SUBJECT], 10, new Set(), now(9, 55))
    expect(due).toHaveLength(1)
    expect(due[0].subject).toBe('Physics')
    expect(due[0].room).toBe('Lab 2')
    expect(due[0].key).toBe('class-12:2026-12-11')
  })

  it('does not fire before the window or after the class started', () => {
    expect(dueClassReminders([SLOT], [SUBJECT], 3, new Set(), now(9, 55))).toHaveLength(0)
    expect(dueClassReminders([SLOT], [SUBJECT], 10, new Set(), now(10, 1))).toHaveLength(0)
  })

  it('does not fire on another weekday', () => {
    const thursday = new Date(2026, 11, 10, 10, 0, 0)
    expect(dueClassReminders([SLOT], [SUBJECT], 10, new Set(), thursday)).toHaveLength(0)
  })

  it('never repeats an already-toasted class', () => {
    const fired = new Set(['class-12:2026-12-11'])
    expect(dueClassReminders([SLOT], [SUBJECT], 10, fired, now(9, 55))).toHaveLength(0)
  })

  it('treats zero minutes as a short grace window at start time', () => {
    expect(dueClassReminders([SLOT], [SUBJECT], 0, new Set(), now(9, 59))).toHaveLength(1)
    expect(dueClassReminders([SLOT], [SUBJECT], 0, new Set(), now(9, 58))).toHaveLength(0)
  })
})
