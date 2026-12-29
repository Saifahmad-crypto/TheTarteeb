import { useLiveQuery } from 'dexie-react-hooks'
import { SunHorizon } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { todayKey } from '../../lib/dates'

export function MorningBriefingCard() {
  const key = todayKey()
  const summary = useLiveQuery(async () => {
    const items = await db.items.where('scheduledFor').equals(key).toArray()
    const tasks = items.filter((i) => i.kind !== 'habit' && !i.done).length
    const habits = items.filter((i) => i.kind === 'habit').length
    return { tasks, habits }
  }, [key])

  if (!summary) return null

  return (
    <div className="paper flex items-center justify-between gap-3 rounded-2xl border border-line px-4 py-3">
      <div className="flex items-center gap-3">
        <SunHorizon size={22} className="shrink-0 text-accent-text" />
        <div>
          <p className="text-xs font-semibold text-ink">Today&apos;s Briefing</p>
          <p className="text-[11px] text-muted">
            {summary.tasks} task(s) &middot; {summary.habits} habit(s) lined up
          </p>
        </div>
      </div>
    </div>
  )
}
