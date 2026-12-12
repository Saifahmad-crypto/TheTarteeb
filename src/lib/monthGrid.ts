/** Pure month-calendar grid generation and per-day aggregation. */

export interface MonthDay {
  /** YYYY-MM-DD */
  date: string
  dayOfMonth: number
  inMonth: boolean
  isToday: boolean
}

export interface MonthGrid {
  year: number
  /** 0 = January. */
  month: number
  weeks: MonthDay[][]
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function toKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/**
 * Builds a month grid honouring weekStartsOn (0 = Sunday, 1 = Monday).
 * Always returns whole weeks (5 or 6 depending on the month).
 */
export function buildMonthGrid(
  year: number,
  month: number,
  weekStartsOn: number,
  today: string
): MonthGrid {
  const first = new Date(year, month, 1)
  const offset = (first.getDay() - weekStartsOn + 7) % 7
  const gridStart = new Date(year, month, 1 - offset)

  const lastOfMonth = new Date(year, month + 1, 0).getDate()
  const totalCells = Math.ceil((offset + lastOfMonth) / 7) * 7

  const weeks: MonthDay[][] = []
  let week: MonthDay[] = []
  for (let i = 0; i < totalCells; i += 1) {
    const date = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i)
    const key = toKey(date)
    week.push({
      date: key,
      dayOfMonth: date.getDate(),
      inMonth: date.getMonth() === month,
      isToday: key === today
    })
    if (week.length === 7) {
      weeks.push(week)
      week = []
    }
  }
  return { year, month, weeks }
}

/** Shifts a month by delta, returning a normalized {year, month}. */
export function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const date = new Date(year, month + delta, 1)
  return { year: date.getFullYear(), month: date.getMonth() }
}

export interface DayIndicators {
  deadlines: number
  exams: number
  scheduled: number
  hasExam: boolean
  total: number
}

export interface AggregatableItem {
  dueDate?: string | null
  scheduledStart?: string | null
}
export interface AggregatableExam {
  date: string
}

/** Counts deadlines, exams and scheduled blocks for one date. */
export function aggregateDay(
  date: string,
  items: AggregatableItem[],
  exams: AggregatableExam[]
): DayIndicators {
  const deadlines = items.filter((item) => item.dueDate === date).length
  const scheduled = items.filter((item) => item.scheduledStart?.slice(0, 10) === date).length
  const examCount = exams.filter((exam) => exam.date === date).length
  return {
    deadlines,
    exams: examCount,
    scheduled,
    hasExam: examCount > 0,
    total: deadlines + examCount + scheduled
  }
}

/** First N indicator kinds with an overflow count for "+n". */
export function truncateIndicators(
  indicators: DayIndicators,
  max = 3
): Array<{ kind: 'deadline' | 'exam' | 'scheduled'; count: number }> {
  const all: Array<{ kind: 'deadline' | 'exam' | 'scheduled'; count: number }> = []
  if (indicators.exams > 0) all.push({ kind: 'exam', count: indicators.exams })
  if (indicators.deadlines > 0) all.push({ kind: 'deadline', count: indicators.deadlines })
  if (indicators.scheduled > 0) all.push({ kind: 'scheduled', count: indicators.scheduled })
  return all.slice(0, max)
}

export function indicatorOverflow(indicators: DayIndicators, max = 3): number {
  return Math.max(0, truncateIndicators(indicators, 99).length - max)
}
