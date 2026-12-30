import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'

function toDayKey(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function TaskHeatmap() {
  const [selected, setSelected] = useState<{ key: string; count: number } | null>(null)

  const counts = useLiveQuery(async () => {
    const doneItems = await db.items.filter((i) => i.done).toArray()
    const map = new Map<string, number>()
    for (const item of doneItems) {
      const day = (item.completedAt || item.scheduledFor || item.createdAt || '').slice(0, 10)
      if (!day) continue
      map.set(day, (map.get(day) ?? 0) + 1)
    }
    return map
  }, [])

  const days: { key: string; count: number }[] = []
  const today = new Date()
  for (let i = 181; i >= 0; i--) {
    const d = new Date(today)
    d.setDate(today.getDate() - i)
    const key = toDayKey(d)
    days.push({ key, count: counts?.get(key) ?? 0 })
  }

  const totalDone = days.reduce((s, d) => s + d.count, 0)

  return (
    <section className="paper rounded-2xl border border-line p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-bold text-ink">Task Activity</h3>
        <span className="text-xs font-medium text-muted tabular-nums">{totalDone} done (26w)</span>
      </div>
      <div className="overflow-x-auto pb-1">
        <div className="grid w-max grid-flow-col grid-rows-7 gap-[3px]">
        {days.map(({ key, count }) => {
          const level =
            count === 0
              ? 'bg-surface-2'
              : count === 1
                ? 'bg-accent/30'
                : count <= 3
                  ? 'bg-accent/60'
                  : 'bg-accent'
          const isSelected = selected?.key === key
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelected({ key, count })}
              onMouseEnter={() => setSelected({ key, count })}
              aria-label={`${key}: ${count} task(s) done`}
              style={{ width: 10, height: 10, minWidth: 10, minHeight: 10, padding: 0 }}
              className={`rounded-[2px] transition-transform active:scale-125 ${level} ${
                isSelected ? 'ring-2 ring-ink ring-offset-1 ring-offset-surface' : ''
              }`}
            />
          )
        })}
        </div>
      </div>
      <p className="mt-2 text-xs text-muted tabular-nums">
        {selected
          ? `${selected.key}: ${selected.count} ${selected.count === 1 ? 'task' : 'tasks'} done`
          : 'Tap any square to see that day’s count'}
      </p>
    </section>
  )
}
