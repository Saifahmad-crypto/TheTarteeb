import { db } from '../db/db'
import { getMeta, setMeta } from '../db/actions'
import type { WeeklyFocus } from '../types'

export const WEEKLY_FOCUS_KEY = 'weeklyFocus'
export const WEEKLY_FOCUS_SKIPPED_KEY = 'weeklyFocusSkipped'

export function parseWeeklyFocus(value: string | null | undefined): WeeklyFocus | null {
  if (!value) return null
  try {
    const raw = JSON.parse(value) as Partial<WeeklyFocus>
    if (typeof raw.weekStart !== 'string') return null
    const projectId = raw.projectId == null ? null : Number(raw.projectId)
    return {
      weekStart: raw.weekStart,
      projectId: projectId != null && Number.isFinite(projectId) ? projectId : null,
      setAt: typeof raw.setAt === 'string' ? raw.setAt : new Date().toISOString()
    }
  } catch {
    return null
  }
}

export async function getWeeklyFocus(): Promise<WeeklyFocus | null> {
  return parseWeeklyFocus(await getMeta(WEEKLY_FOCUS_KEY))
}

/** Choosing a weekly focus pauses every other open project (never deletes). */
export async function setWeeklyFocus(projectId: number | null, weekStart: string): Promise<void> {
  if (projectId == null) {
    await skipWeeklyFocus(weekStart)
    return
  }
  await db.transaction('rw', db.items, db.meta, async () => {
    await db.meta.put({
      key: WEEKLY_FOCUS_KEY,
      value: JSON.stringify({ weekStart, projectId, setAt: new Date().toISOString() } satisfies WeeklyFocus)
    })
    await db.items
      .where('kind')
      .equals('project')
      .modify((item) => {
        if (item.done) return
        item.paused = item.id !== projectId
      })
  })
}

export async function skipWeeklyFocus(weekStart: string): Promise<void> {
  await setMeta(WEEKLY_FOCUS_SKIPPED_KEY, weekStart)
}
