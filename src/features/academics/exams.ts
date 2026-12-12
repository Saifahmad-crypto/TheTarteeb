import type { Exam } from '../../types'
import { dayDiff, todayKey } from '../../lib/dates'

export type ExamCountdownKind = 'past' | 'today' | 'tomorrow' | 'future'

export function examDaysLeft(date: string, today: string = todayKey()): number {
  return dayDiff(today, date)
}

export function examCountdownKind(date: string, today: string = todayKey()): ExamCountdownKind {
  const left = examDaysLeft(date, today)
  if (left < 0) return 'past'
  if (left === 0) return 'today'
  if (left === 1) return 'tomorrow'
  return 'future'
}

/**
 * Remaining unstudied chapters spread across the days left.
 * `null` means the number cannot be shown (no syllabus, or no days left).
 */
export function chaptersPerDay(remainingChapters: number, daysLeft: number): number | null {
  if (!Number.isFinite(remainingChapters) || remainingChapters < 0) return null
  if (remainingChapters === 0) return 0
  if (!Number.isFinite(daysLeft) || daysLeft <= 0) return null
  return remainingChapters / daysLeft
}

export function formatChaptersPerDay(value: number | null): string {
  if (value == null) return '—'
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

/** Upcoming exams, soonest first. */
export function upcomingExams<T extends Pick<Exam, 'date' | 'startTime'>>(
  exams: T[],
  today: string = todayKey()
): T[] {
  return exams
    .filter((exam) => examDaysLeft(exam.date, today) >= 0)
    .sort((a, b) => (a.date + (a.startTime ?? '')).localeCompare(b.date + (b.startTime ?? '')))
}

/** Past exams, newest first. */
export function pastExams<T extends Pick<Exam, 'date' | 'startTime'>>(
  exams: T[],
  today: string = todayKey()
): T[] {
  return exams
    .filter((exam) => examDaysLeft(exam.date, today) < 0)
    .sort((a, b) => (b.date + (b.startTime ?? '')).localeCompare(a.date + (a.startTime ?? '')))
}

/** Soonest exam inside the next `days` days (today included), or null. */
export function nextExamWithin<T extends Pick<Exam, 'date' | 'startTime'>>(
  exams: T[],
  days = 30,
  today: string = todayKey()
): T | null {
  const upcoming = upcomingExams(exams, today).filter(
    (exam) => examDaysLeft(exam.date, today) <= days
  )
  return upcoming[0] ?? null
}
