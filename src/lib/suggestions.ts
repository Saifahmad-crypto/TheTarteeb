import type { Exam, Item, Slot, Subject, SyllabusChapter } from '../types'
import { dayDiff, keyToDate } from './dates'

export type SuggestionReason =
  | 'overdue'
  | 'dueToday'
  | 'dueWithin2Days'
  | 'examWithin7Days'
  | 'recurringToday'
  | 'focusProject'
  | 'classToday'
  | 'learningQueue'

export interface Suggestion {
  item: Item
  score: number
  reason: SuggestionReason
}

export interface SuggestState {
  items: Item[]
  projects: Item[]
  subjects: Subject[]
  slots: Slot[]
  syllabusChapters: SyllabusChapter[]
  exams: Exam[]
  today: string
  todayThreeIds: Set<number>
  dismissedIds: Set<number>
  focusProjectId: number | null
}

export const SUGGEST_WEIGHTS = {
  overdue: 100,
  dueToday: 90,
  dueWithin2Days: 60,
  recurringToday: 50,
  focusProject: 45,
  examWithin7Days: 40,
  classToday: 30,
  learningQueue: 20,
  agePer3Days: 1,
  ageCap: 15
} as const

/** Reasons in descending individual weight — the top match becomes the chip. */

function weekdayOf(key: string): number {
  return keyToDate(key).getDay()
}

function subjectHasExamWithin(subjectId: number, exams: Exam[], today: string, withinDays: number): boolean {
  return exams.some(
    (exam) =>
      exam.subjectId === subjectId &&
      dayDiff(today, exam.date) >= 0 &&
      dayDiff(today, exam.date) <= withinDays
  )
}

function subjectHasClassToday(subjectId: number, slots: Slot[], today: string): boolean {
  const w = weekdayOf(today)
  return slots.some((slot) => slot.subjectId === subjectId && slot.weekday === w)
}

function itemSubjectId(
  item: Item,
  chaptersById: Map<number, SyllabusChapter>
): number | null {
  if (item.syllabusChapterId != null) {
    return chaptersById.get(item.syllabusChapterId)?.subjectId ?? null
  }
  return null
}

function bestReason(
  item: Item,
  state: SuggestState,
  chaptersById: Map<number, SyllabusChapter>
): SuggestionReason | null {
  const due = item.dueDate
  const overdue = due != null && dayDiff(state.today, due) < 0
  const dueToday = due != null && dayDiff(state.today, due) === 0
  const dueWithin2 = due != null && dayDiff(state.today, due) >= 1 && dayDiff(state.today, due) <= 2
  const recurringToday = item.repeatId != null && dueToday
  const isFocusProject = item.kind === 'project' && item.id === state.focusProjectId && item.nextStep != null
  const subjId = itemSubjectId(item, chaptersById)
  const examSoon = subjId != null && subjectHasExamWithin(subjId, state.exams, state.today, 7)
  const classToday = subjId != null && subjectHasClassToday(subjId, state.slots, state.today)
  const learningQueue = item.kind === 'learning' && item.learningStatus === 'active'

  const checks: Array<[boolean, SuggestionReason]> = [
    [overdue, 'overdue'],
    [dueToday, 'dueToday'],
    [dueWithin2, 'dueWithin2Days'],
    [recurringToday, 'recurringToday'],
    [isFocusProject, 'focusProject'],
    [examSoon, 'examWithin7Days'],
    [classToday, 'classToday'],
    [learningQueue, 'learningQueue']
  ]

  for (const [match, reason] of checks) {
    if (match) return reason
  }
  return null
}

export function suggestTop3(state: SuggestState): Suggestion[] {
  const { today, todayThreeIds, dismissedIds, focusProjectId } = state
  const chaptersById = new Map(state.syllabusChapters.map((c) => [c.id!, c]))

  const candidates: Suggestion[] = []

  for (const item of state.items) {
    if (item.done) continue
    if (item.kind === 'habit') continue
    if (todayThreeIds.has(item.id)) continue
    if (dismissedIds.has(item.id)) continue
    // Paused projects excluded unless it is the weekly focus project.
    if (item.kind === 'project' && item.paused && item.id !== focusProjectId) continue
    // Non-focus projects are candidates only when they have a next step.
    if (item.kind === 'project' && !item.nextStep) continue

    const reason = bestReason(item, state, chaptersById)
    if (!reason) continue

    const due = item.dueDate
    const overdue = due != null && dayDiff(today, due) < 0
    const dueToday = due != null && dayDiff(today, due) === 0
    const dueWithin2 = due != null && dayDiff(today, due) >= 1 && dayDiff(today, due) <= 2
    const recurringToday = item.repeatId != null && dueToday
    const isFocusProject = item.kind === 'project' && item.id === focusProjectId && item.nextStep != null
    const subjId = itemSubjectId(item, chaptersById)
    const examSoon = subjId != null && subjectHasExamWithin(subjId, state.exams, today, 7)
    const classToday = subjId != null && subjectHasClassToday(subjId, state.slots, today)
    const learningQueue = item.kind === 'learning' && item.learningStatus === 'active'

    let score = 0
    if (overdue) score += SUGGEST_WEIGHTS.overdue
    if (dueToday) score += SUGGEST_WEIGHTS.dueToday
    if (dueWithin2) score += SUGGEST_WEIGHTS.dueWithin2Days
    if (recurringToday) score += SUGGEST_WEIGHTS.recurringToday
    if (isFocusProject) score += SUGGEST_WEIGHTS.focusProject
    if (examSoon) score += SUGGEST_WEIGHTS.examWithin7Days
    if (classToday) score += SUGGEST_WEIGHTS.classToday
    if (learningQueue) score += SUGGEST_WEIGHTS.learningQueue

    // Age bonus: +1 per 3 days since creation, capped.
    const createdKey = item.createdAt.slice(0, 10)
    const ageDays = dayDiff(createdKey, today)
    if (ageDays > 0) {
      score += Math.min(SUGGEST_WEIGHTS.ageCap, Math.floor(ageDays / 3) * SUGGEST_WEIGHTS.agePer3Days)
    }

    candidates.push({ item, score, reason })
  }

  // Deterministic tie-breaks: score desc, earlier due date (null last),
  // older createdAt, lower id.
  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    const da = a.item.dueDate ?? '9999-12-31'
    const db = b.item.dueDate ?? '9999-12-31'
    if (da !== db) return da.localeCompare(db)
    if (a.item.createdAt !== b.item.createdAt) return a.item.createdAt.localeCompare(b.item.createdAt)
    return a.item.id - b.item.id
  })

  // Variety rule: at most 2 from the same project/subject group.
  const groupCount = new Map<string, number>()
  const groupKey = (item: Item): string => {
    const subj = itemSubjectId(item, chaptersById)
    if (subj != null) return `subject:${subj}`
    if (item.projectId != null) return `project:${item.projectId}`
    return `item:${item.id}`
  }

  const picked: Suggestion[] = []
  for (const cand of candidates) {
    const key = groupKey(cand.item)
    const n = groupCount.get(key) ?? 0
    if (n < 2) {
      groupCount.set(key, n + 1)
      picked.push(cand)
    }
    if (picked.length >= 3) break
  }

  // Unless fewer candidates exist, fill remaining slots ignoring the cap.
  if (picked.length < 3) {
    for (const cand of candidates) {
      if (picked.some((p) => p.item.id === cand.item.id)) continue
      picked.push(cand)
      if (picked.length >= 3) break
    }
  }

  return picked.slice(0, 3)
}
