import { db } from './db'
import type { WeeklyReview, WeeklyReviewGoal } from '../types'

const EMPTY_ANSWERS = { wentWell: '', gotInTheWay: '', changeOne: '' }

export async function getReview(weekStart: string): Promise<WeeklyReview | undefined> {
  return db.weeklyReviews.get(weekStart)
}

export async function listReviews(): Promise<WeeklyReview[]> {
  const rows = await db.weeklyReviews.toArray()
  return rows.sort((a, b) => b.weekStart.localeCompare(a.weekStart))
}

/** Creates or merges a draft review row (completedAt untouched). */
export async function saveDraftReview(
  weekStart: string,
  patch: Partial<Pick<WeeklyReview, 'answers' | 'goals' | 'focusProjectId'>>
): Promise<void> {
  const existing = await db.weeklyReviews.get(weekStart)
  const row: WeeklyReview = existing ?? {
    weekStart,
    completedAt: null,
    answers: { ...EMPTY_ANSWERS },
    goals: [],
    focusProjectId: null,
    snapshot: null
  }
  await db.weeklyReviews.put({ ...row, ...patch, weekStart })
}

export async function completeReview(
  weekStart: string,
  patch: Partial<Pick<WeeklyReview, 'answers' | 'goals' | 'focusProjectId'>>,
  snapshot: WeeklyReview['snapshot']
): Promise<void> {
  const existing = await db.weeklyReviews.get(weekStart)
  const row: WeeklyReview = existing ?? {
    weekStart,
    completedAt: null,
    answers: { ...EMPTY_ANSWERS },
    goals: [],
    focusProjectId: null,
    snapshot: null
  }
  await db.weeklyReviews.put({
    ...row,
    ...patch,
    weekStart,
    completedAt: new Date().toISOString(),
    snapshot
  })
}

export async function setReviewGoalDone(weekStart: string, goalId: string, done: boolean): Promise<void> {
  const existing = await db.weeklyReviews.get(weekStart)
  if (!existing) return
  const goals: WeeklyReviewGoal[] = existing.goals.map((g) => (g.id === goalId ? { ...g, done } : g))
  await db.weeklyReviews.update(weekStart, { goals })
}

export async function updateReviewAnswers(
  weekStart: string,
  answers: WeeklyReview['answers']
): Promise<void> {
  const existing = await db.weeklyReviews.get(weekStart)
  if (!existing) {
    await db.weeklyReviews.put({
      weekStart,
      completedAt: null,
      answers,
      goals: [],
      focusProjectId: null,
      snapshot: null
    })
    return
  }
  await db.weeklyReviews.update(weekStart, { answers })
}
