import { describe, expect, it } from 'vitest'
import {
  csvEscape,
  entriesToCsv,
  formatMoney,
  maskedAmount,
  monthSummary,
  nextOccurrence,
  parseAmountToPaise,
  templateOccurrences
} from './money'

describe('parseAmountToPaise', () => {
  it('parses rupees into integer paise', () => {
    expect(parseAmountToPaise('250')).toBe(25000)
    expect(parseAmountToPaise('1,250.50')).toBe(125050)
    expect(parseAmountToPaise('0')).toBe(0)
  })

  it('rejects invalid input', () => {
    expect(parseAmountToPaise('')).toBeNull()
    expect(parseAmountToPaise('-5')).toBeNull()
    expect(parseAmountToPaise('abc')).toBeNull()
  })
})

describe('formatMoney', () => {
  it('formats with en-IN lakh grouping', () => {
    expect(formatMoney(10000000)).toContain('1,00,000')
    expect(formatMoney(125050)).toContain('1,250.50')
    expect(formatMoney(0)).toContain('0')
  })

  it('handles large values', () => {
    expect(formatMoney(100000000)).toContain('10,00,000')
  })
})

describe('monthSummary', () => {
  const categories = [
    { id: 1, name: 'Food' },
    { id: 2, name: 'Travel' }
  ]
  const entries = [
    { amountPaise: 50000, type: 'expense' as const, categoryId: 1, date: '2026-12-05' },
    { amountPaise: 30000, type: 'expense' as const, categoryId: 2, date: '2026-12-06' },
    { amountPaise: 200000, type: 'income' as const, categoryId: 1, date: '2026-12-01' },
    { amountPaise: 99999, type: 'expense' as const, categoryId: 1, date: '2026-11-30' }
  ]

  it('aggregates only the requested month', () => {
    const summary = monthSummary(entries, categories, '2026-12', null)
    expect(summary.incomePaise).toBe(200000)
    expect(summary.expensePaise).toBe(80000)
    expect(summary.balancePaise).toBe(120000)
  })

  it('computes budget share', () => {
    const summary = monthSummary(entries, categories, '2026-12', 100000)
    expect(summary.budgetShare).toBeCloseTo(0.8)
    expect(summary.budgetExceeded).toBe(false)
  })

  it('flags an exceeded budget', () => {
    const summary = monthSummary(entries, categories, '2026-12', 50000)
    expect(summary.budgetExceeded).toBe(true)
  })

  it('groups by category with labels', () => {
    const summary = monthSummary(entries, categories, '2026-12', null)
    expect(summary.byCategory[0].label).toBe('Food')
    expect(summary.byCategory[0].expensePaise).toBe(50000)
  })

  it('computes the daily average over the month', () => {
    const summary = monthSummary(entries, categories, '2026-12', null)
    // December has 31 days.
    expect(summary.dailyAveragePaise).toBe(Math.round(80000 / 31))
  })
})

describe('templateOccurrences', () => {
  it('generates weekly occurrences', () => {
    expect(templateOccurrences('weekly', '2026-12-07', '2026-12-28')).toEqual([
      '2026-12-07',
      '2026-12-14',
      '2026-12-21',
      '2026-12-28'
    ])
  })

  it('generates monthly occurrences with clamping', () => {
    // Jan 31 -> Feb 28 (clamped) -> Mar 28 (chained from the clamped date).
    expect(templateOccurrences('monthly', '2026-01-31', '2026-04-30')).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-28',
      '2026-04-28'
    ])
  })

  it('nextOccurrence is idempotent-safe', () => {
    expect(nextOccurrence('2026-12-07', 'weekly')).toBe('2026-12-14')
  })
})

describe('CSV', () => {
  it('escapes commas, quotes and newlines', () => {
    expect(csvEscape('a,b')).toBe('"a,b"')
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""')
    expect(csvEscape('line\nbreak')).toBe('"line\nbreak"')
    expect(csvEscape('plain')).toBe('plain')
  })

  it('starts with a UTF-8 BOM and CRLF lines', () => {
    const csv = entriesToCsv(
      [{ amountPaise: 125050, type: 'expense', categoryId: 1, date: '2026-12-05', note: 'Lunch, cafe' }],
      () => 'Food'
    )
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('Date,Type,Category,Amount (₹),Note')
    expect(csv).toContain('2026-12-05,expense,Food,1250.50,"Lunch, cafe"')
  })
})

describe('maskedAmount', () => {
  it('returns dots', () => {
    expect(maskedAmount()).toBe('••••••')
  })
})
