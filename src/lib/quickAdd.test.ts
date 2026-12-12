import { describe, expect, it } from 'vitest'
import { parseQuickAdd, type QuickAddNow, type QuickAddProject } from './quickAdd'

// 2026-12-12 is a Saturday, 10:00 AM.
const now: QuickAddNow = { today: '2026-12-12', minutes: 10 * 60 }

const projects: QuickAddProject[] = [
  { id: 5, title: 'Neetora' },
  { id: 9, title: 'Physics Lab' }
]

function parse(text: string, locale: 'en' | 'hinglish' = 'en') {
  return parseQuickAdd(text, now, projects, locale)
}

describe('plain text falls back to null', () => {
  it('returns null for a plain task', () => {
    expect(parse('buy milk')).toBeNull()
  })

  it('returns null for empty input', () => {
    expect(parse('')).toBeNull()
    expect(parse('   ')).toBeNull()
  })

  it('keeps an unknown #tag as text (plain fallback)', () => {
    // Nothing special matched, so the caller treats it as a plain task.
    expect(parse('#unknown fix navbar')).toBeNull()
  })

  it('falls back to original text when the title would be empty', () => {
    expect(parse('tomorrow')).toBeNull()
  })
})

describe('relative days (English + Hinglish)', () => {
  it('parses today / aaj', () => {
    expect(parse('submit report today')?.dueDate).toBe('2026-12-12')
    expect(parse('report aaj submit karo', 'hinglish')?.dueDate).toBe('2026-12-12')
  })

  it('parses tomorrow / kal', () => {
    expect(parse('call dentist tomorrow')?.dueDate).toBe('2026-12-13')
    expect(parse('kal dentist ko call karo', 'hinglish')?.dueDate).toBe('2026-12-13')
  })

  it('parses day after tomorrow / parso', () => {
    expect(parse('submit form day after tomorrow')?.dueDate).toBe('2026-12-14')
    expect(parse('parso form jama karo', 'hinglish')?.dueDate).toBe('2026-12-14')
  })

  it('strips recognised words from the title', () => {
    expect(parse('submit report tomorrow')?.title).toBe('submit report')
  })
})

describe('weekdays', () => {
  it('resolves the next occurrence of a weekday', () => {
    // Today is Saturday; the next Monday is 2026-12-14.
    expect(parse('physics lab file mon')?.dueDate).toBe('2026-12-14')
    expect(parse('physics lab file monday')?.dueDate).toBe('2026-12-14')
  })

  it('keeps today when the weekday is today and the time is still ahead', () => {
    // Saturday lab at 5pm (future) -> today.
    expect(parse('lab sat 5pm')?.dueDate).toBe('2026-12-12')
    expect(parse('lab saturday 5pm')?.dueDate).toBe('2026-12-12')
  })

  it('rolls to next week when the same-day time has passed', () => {
    // Saturday 9am already passed at 10am -> next Saturday.
    expect(parse('lab sat 9am')?.dueDate).toBe('2026-12-19')
  })
})

describe('next week and in-N-days', () => {
  it('parses next week / agle hafte', () => {
    expect(parse('renew library book next week')?.dueDate).toBe('2026-12-19')
    expect(parse('agle hafte library book renew karo', 'hinglish')?.dueDate).toBe('2026-12-19')
  })

  it('parses in 3 days / 3 din me', () => {
    expect(parse('pay fees in 3 days')?.dueDate).toBe('2026-12-15')
    expect(parse('fees 3 din me jama karo', 'hinglish')?.dueDate).toBe('2026-12-15')
  })
})

describe('explicit dates', () => {
  it('parses "18 dec" as the next future occurrence', () => {
    expect(parse('submit assignment 18 dec')?.dueDate).toBe('2026-12-18')
  })

  it('rolls to next year when the date has passed', () => {
    expect(parse('party 5 jan')?.dueDate).toBe('2027-01-05')
  })

  it('parses 18/12 numeric dates', () => {
    expect(parse('exam 18/12')?.dueDate).toBe('2026-12-18')
  })

  it('parses ordinal "18th december"', () => {
    expect(parse('deadline 18th december')?.dueDate).toBe('2026-12-18')
  })
})

describe('times', () => {
  it('parses 5pm and 5:30 pm', () => {
    const five = parse('call mom tomorrow 5pm')
    expect(five?.time).toBe('17:00')
    expect(five?.dueDate).toBe('2026-12-13')

    const half = parse('call mom tomorrow 5:30 pm')
    expect(half?.time).toBe('17:30')
  })

  it('parses 24-hour 17:30', () => {
    expect(parse('meeting friday 17:30')?.time).toBe('17:30')
  })

  it('treats "5 baje" without a period word as no time', () => {
    const result = parse('call 5 baje tomorrow')
    // tomorrow still recognised; time not.
    expect(result?.dueDate).toBe('2026-12-13')
    expect(result?.time).toBeNull()
    expect(result?.title).toContain('5 baje')
  })

  it('treats "5 baje shaam" as 17:00 with a period word', () => {
    const result = parse('shaam 5 baje call karo tomorrow', 'hinglish')
    expect(result?.time).toBe('17:00')
  })

  it('never makes a deadline from a time alone', () => {
    // A time with no date: no special structure.
    expect(parse('call mom 5pm')?.dueDate ?? null).toBeNull()
  })
})

describe('repeats', () => {
  it('recognises daily / roz', () => {
    expect(parse('walk daily')?.recurrence?.type).toBe('daily')
    expect(parse('roz walk karo', 'hinglish')?.recurrence?.type).toBe('daily')
  })

  it('recognises weekly', () => {
    expect(parse('weekly review')?.recurrence?.type).toBe('weekly')
  })

  it('recognises "every monday" as a weekly recurrence on Monday', () => {
    const result = parse('gym every monday')
    expect(result?.recurrence?.type).toBe('weekly')
    expect(result?.recurrence?.weekdays).toEqual([1])
  })
})

describe('project tags', () => {
  it('matches a known #tag to a project', () => {
    const result = parse('#neetora fix navbar')
    expect(result?.projectId).toBe(5)
    expect(result?.projectTitle).toBe('Neetora')
    expect(result?.title).toBe('fix navbar')
  })

  it('is case-insensitive', () => {
    expect(parse('#NEETORA fix navbar')?.projectId).toBe(5)
  })

  it('supports prefix matching', () => {
    expect(parse('#neet fix navbar')?.projectId).toBe(5)
  })
})

describe('combined phrases', () => {
  it('parses the spec examples', () => {
    const deadline = parse('physics lab file fri 5pm')
    expect(deadline?.dueDate).toBe('2026-12-18')
    expect(deadline?.time).toBe('17:00')
    expect(deadline?.title).toBe('physics lab file')

    const project = parse('#neetora fix navbar')
    expect(project?.projectId).toBe(5)
    expect(project?.title).toBe('fix navbar')
  })
})

describe('month-end and year rollover', () => {
  it('handles month-end dates', () => {
    // 2026-12-12; "31 dec" stays this year.
    expect(parse('party 31 dec')?.dueDate).toBe('2026-12-31')
  })

  it('rolls past year-end into January', () => {
    expect(parse('new year prep 1 jan')?.dueDate).toBe('2027-01-01')
  })

  it('handles in-N-days across the year boundary', () => {
    // 12 Dec + 25 days = 6 Jan 2027.
    expect(parse('archive in 25 days')?.dueDate).toBe('2027-01-06')
  })
})
