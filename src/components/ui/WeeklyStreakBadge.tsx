import { useLiveQuery } from 'dexie-react-hooks'
import { Flame } from '@phosphor-icons/react'
import { db } from '../../db/db'

export function WeeklyStreakBadge() {
  const streak = useLiveQuery(async () => {
    const done = await db.items.filter((i) => i.done).toArray()
    const weeks = new Set(
      done
        .map((i) => (i.completedAt || i.scheduledFor || '').slice(0, 10))
        .filter(Boolean)
        .map((d) => {
          const dt = new Date(d)
          const jan1 = new Date(dt.getFullYear(), 0, 1)
          const wk = Math.ceil(((dt.getTime() - jan1.getTime()) / 86400000 + jan1.getDay() + 1) / 7)
          return `${dt.getFullYear()}-W${wk}`
        })
    )
    return weeks.size
  }, [])

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-text tabular-nums">
      <Flame size={14} weight="fill" />
      {streak ?? 0} active week{(streak ?? 0) === 1 ? '' : 's'}
    </span>
  )
}
