/** Pure money maths. Amounts are integer paise — never floats. */

export interface MoneyEntryLike {
  amountPaise: number
  type: 'expense' | 'income'
  categoryId: number
  date: string
  note?: string
}

/** Parses a user-typed amount (rupees, e.g. "1,250.50") into integer paise. */
export function parseAmountToPaise(input: string): number | null {
  const cleaned = input.trim().replace(/,/g, '').replace(/₹/g, '').trim()
  if (!cleaned) return null
  const value = Number(cleaned)
  if (!Number.isFinite(value) || value < 0) return null
  return Math.round(value * 100)
}

/** Formats integer paise as INR with en-IN grouping (lakh/crore). */
export function formatMoney(paise: number, currency = 'INR'): string {
  const rupees = paise / 100
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: paise % 100 === 0 ? 0 : 2
    }).format(rupees)
  } catch {
    const rounded = Math.round(rupees).toLocaleString('en-IN')
    return `₹${rounded}`
  }
}

/** Formats without the currency symbol (for compact cells). */
export function formatMoneyPlain(paise: number, currency = 'INR'): string {
  const formatted = formatMoney(paise, currency)
  return formatted.replace(/^[^\d-]+/, '')
}

export interface MonthSummary {
  incomePaise: number
  expensePaise: number
  balancePaise: number
  /** Spent as a share of the budget (0-1+), null when no budget. */
  budgetShare: number | null
  budgetExceeded: boolean
  dailyAveragePaise: number
  byCategory: Array<{ categoryId: number; label: string; expensePaise: number; incomePaise: number }>
}

/** Aggregates one calendar month ("YYYY-MM") of entries. */
export function monthSummary(
  entries: MoneyEntryLike[],
  categories: Array<{ id?: number; name: string }>,
  monthKey: string,
  budgetPaise: number | null
): MonthSummary {
  const nameById = new Map(categories.map((c) => [c.id, c.name]))
  const inMonth = entries.filter((e) => e.date.startsWith(monthKey))
  const income = inMonth.filter((e) => e.type === 'income').reduce((sum, e) => sum + e.amountPaise, 0)
  const expense = inMonth.filter((e) => e.type === 'expense').reduce((sum, e) => sum + e.amountPaise, 0)

  const byCat = new Map<number, { expensePaise: number; incomePaise: number }>()
  for (const entry of inMonth) {
    const row = byCat.get(entry.categoryId) ?? { expensePaise: 0, incomePaise: 0 }
    if (entry.type === 'expense') row.expensePaise += entry.amountPaise
    else row.incomePaise += entry.amountPaise
    byCat.set(entry.categoryId, row)
  }
  const byCategory = [...byCat.entries()]
    .map(([categoryId, totals]) => ({
      categoryId,
      label: nameById.get(categoryId) ?? String(categoryId),
      ...totals
    }))
    .sort((a, b) => b.expensePaise - a.expensePaise)

  const daysInMonth = new Date(Number(monthKey.slice(0, 4)), Number(monthKey.slice(5, 7)), 0).getDate()
  const budgetShare = budgetPaise != null && budgetPaise > 0 ? expense / budgetPaise : null

  return {
    incomePaise: income,
    expensePaise: expense,
    balancePaise: income - expense,
    budgetShare,
    budgetExceeded: budgetShare != null && budgetShare >= 1,
    dailyAveragePaise: daysInMonth > 0 ? Math.round(expense / daysInMonth) : 0,
    byCategory
  }
}

/** Next occurrence dates for a template up to `until` (inclusive). */
export function templateOccurrences(
  cadence: 'weekly' | 'monthly',
  startDate: string,
  until: string
): string[] {
  const result: string[] = []
  let cursor = startDate
  for (let guard = 0; guard < 366; guard += 1) {
    if (cursor > until) break
    result.push(cursor)
    cursor = nextOccurrence(cursor, cadence)
  }
  return result
}

export function nextOccurrence(date: string, cadence: 'weekly' | 'monthly'): string {
  const d = new Date(`${date}T12:00:00`)
  const pad = (v: number) => String(v).padStart(2, '0')
  if (cadence === 'weekly') {
    d.setDate(d.getDate() + 7)
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  }
  // Monthly: keep the same day-of-month, clamped to the target month's length.
  const day = d.getDate()
  const target = new Date(d.getFullYear(), d.getMonth() + 1, 1)
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(Math.min(day, last))}`
}

/** CSV for a month, with UTF-8 BOM so spreadsheets open it correctly. */
export function entriesToCsv(
  entries: MoneyEntryLike[],
  categoryName: (id: number) => string
): string {
  const header = 'Date,Type,Category,Amount (₹),Note'
  const lines = [...entries]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((entry) => {
      const amount = (entry.amountPaise / 100).toFixed(2)
      return [entry.date, entry.type, csvEscape(categoryName(entry.categoryId)), amount, csvEscape(entry.note ?? '')].join(',')
    })
  return '\uFEFF' + [header, ...lines].join('\r\n') + '\r\n'
}

export function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

/** Masked amount for hide-amounts mode. */
export function maskedAmount(): string {
  return '••••••'
}
