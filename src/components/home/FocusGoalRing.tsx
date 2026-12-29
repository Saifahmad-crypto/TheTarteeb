import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import { todayKey } from '../../lib/dates'

interface FocusGoalRingProps {
  goalMinutes?: number
}

export function FocusGoalRing({ goalMinutes = 60 }: FocusGoalRingProps) {
  const key = todayKey()
  const minutes = useLiveQuery(async () => {
    const sessions = await db.sessions.where('startedAt').startsWith(key).toArray()
    return Math.round(
      sessions.reduce((sum, s) => sum + ((s as { durationSeconds?: number }).durationSeconds ?? 0), 0) / 60
    )
  }, [key])

  const current = minutes ?? 0
  const pct = Math.min(1, current / Math.max(1, goalMinutes))
  const r = 18
  const c = 2 * Math.PI * r
  const offset = c * (1 - pct)

  return (
    <div className="paper inline-flex items-center gap-3 rounded-2xl border border-line px-3.5 py-2.5">
      <svg width="44" height="44" viewBox="0 0 44 44" className="-rotate-90">
        <circle cx="22" cy="22" r={r} fill="none" stroke="rgb(var(--line))" strokeWidth="4" />
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke="rgb(var(--accent))"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <div>
        <p className="text-xs font-semibold text-ink tabular-nums">
          {current} / {goalMinutes} min
        </p>
        <p className="text-[11px] text-muted">Daily focus goal</p>
      </div>
    </div>
  )
}
