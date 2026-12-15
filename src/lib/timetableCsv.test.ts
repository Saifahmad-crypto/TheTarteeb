import { describe, expect, it } from 'vitest'
import { parseTimetableCsv, parseWeekday } from './timetableCsv'

describe('parseTimetableCsv', () => {
  it('parses a headed CSV', () => {
    const rows = parseTimetableCsv(
      'day,subject,start,end,room\nMonday,Physics,10:00,11:00,R-204\nTue,Maths,9:05,10:00,'
    )
    expect(rows.skipped).toBe(0)
    expect(rows.rows).toEqual([
      { weekday: 1, subjectName: 'Physics', code: '', startTime: '10:00', endTime: '11:00', room: 'R-204' },
      { weekday: 2, subjectName: 'Maths', code: '', startTime: '09:05', endTime: '10:00', room: null }
    ])
  })

  it('parses headerless rows in day,subject,start,end,room order', () => {
    const rows = parseTimetableCsv('Wed,Chemistry Lab,14:00,16:30,Lab 2')
    expect(rows.rows[0]).toMatchObject({ weekday: 3, subjectName: 'Chemistry Lab', endTime: '16:30' })
  })

  it('skips invalid rows and counts them', () => {
    const rows = parseTimetableCsv('day,subject,start,end,room\nFunday,Sports,25:00,26:00,\nMonday,Maths,11:00,10:00,')
    expect(rows.rows).toEqual([])
    expect(rows.skipped).toBe(2)
  })

  it('maps weekday names and numbers', () => {
    expect(parseWeekday('Sunday')).toBe(0)
    expect(parseWeekday('thu')).toBe(4)
    expect(parseWeekday('7')).toBe(0)
    expect(parseWeekday('noday')).toBeNull()
  })
})
