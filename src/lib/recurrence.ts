import type { Recurrence } from '../types'
import { keyToDate } from '../lib/dates'

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6]

/** Add N days to a YYYY-MM-DD key. */
function addDaysKey(key: string, n: number): string {
  const d = keyToDate(key)
  d.setDate(d.getDate() + n)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** First day `day` strictly after `afterDate`, clamped to the month's length. */
function nextMonthlyKey(afterDate: string, day: number): string {
  const d = keyToDate(afterDate)
  const fmt = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

  const thisMonthLast = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  const thisMonthDay = Math.min(day, thisMonthLast)
  if (thisMonthDay > d.getDate()) return fmt(new Date(d.getFullYear(), d.getMonth(), thisMonthDay))

  const next = new Date(d.getFullYear(), d.getMonth() + 1, 1)
  const nextMonthLast = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()
  return fmt(new Date(next.getFullYear(), next.getMonth(), Math.min(day, nextMonthLast)))
}

export function nextOccurrence(afterDate: string, recurrence: Recurrence): string | null {
  const { type, interval = 1, weekdays = [], monthDay, endDate } = recurrence
  const end = endDate ? keyToDate(endDate) : null

  let candidate: Date

  switch (type) {
    case 'daily': {
      candidate = keyToDate(addDaysKey(afterDate, interval))
      break
    }
    case 'weekly': {
      const days = weekdays.length > 0 ? weekdays : WEEKDAYS
      let best: Date | null = null
      for (let offset = 1; offset <= 7; offset += 1) {
        const d = keyToDate(addDaysKey(afterDate, offset))
        const w = d.getDay()
        if (days.includes(w)) {
          best = d
          break
        }
      }
      if (!best) return null
      candidate = best
      break
    }
    case 'monthly': {
      if (monthDay == null) return null
      candidate = keyToDate(nextMonthlyKey(afterDate, monthDay))
      break
    }
    case 'every_n_days': {
      candidate = keyToDate(addDaysKey(afterDate, Math.max(1, interval)))
      break
    }
    case 'every_n_weeks': {
      candidate = keyToDate(addDaysKey(afterDate, 7 * Math.max(1, interval)))
      break
    }
    default:
      return null
  }

  if (end && candidate.getTime() > end.getTime()) return null

  const y = candidate.getFullYear()
  const m = String(candidate.getMonth() + 1).padStart(2, '0')
  const dd = String(candidate.getDate()).padStart(2, '0')
  return `${y}-${m}-${dd}`
}

export function nextOccurrences(
  afterDate: string,
  recurrence: Recurrence,
  limit = 12
): string[] {
  const results: string[] = []
  let current = afterDate
  for (let i = 0; i < limit * 3; i += 1) {
    const next = nextOccurrence(current, recurrence)
    if (!next) break
    results.push(next)
    current = next
    if (results.length >= limit) break
  }
  return results
}
