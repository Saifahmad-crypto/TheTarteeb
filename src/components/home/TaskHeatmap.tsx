import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'

function toDayKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function levelClass(count: number): string {
  if (count === 0) return 'bg-surface-2'
  if (count === 1) return 'bg-emerald-500/35'
  if (count <= 3) return 'bg-emerald-500/65'
  if (count <= 5) return 'bg-emerald-500/85'
  return 'bg-emerald-500'
}

export function TaskHeatmap() {
  const [selected, setSelected] = useState<{ key: string; count: number } | null>(null)

  const counts = useLiveQuery(async () => {
    const items = await db.items.toArray()
    const map = new Map<string, number>()
    for (const item of items) {
      if (!item.done) continue
      const raw = item.completedAt ?? item.scheduledFor ?? item.dueDate
      if (!raw) continue
      const key = raw.slice(0, 10)
      map.set(key, (map.get(key) ?? 0) + 1)
    }
    return map
  }, [])

  const today = new Date()
  // Align start to Sunday so rows 0..6 are Sun..Sat (Mon=1, Wed=3, Fri=5)
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const start = new Date(end)
  start.setDate(end.getDate() - 181)
  start.setDate(start.getDate() - start.getDay())

  const weeks: Array<Array<{ key: string; count: number; date: Date; future: boolean }>> = []
  const cursor = new Date(start)
  while (cursor <= end) {
    const week: Array<{ key: string; count: number; date: Date; future: boolean }> = []
    for (let r = 0; r < 7; r++) {
      const d = new Date(cursor)
      const key = toDayKey(d)
      const future = d > end
      week.push({ key, count: future ? 0 : (counts?.get(key) ?? 0), date: d, future })
      cursor.setDate(cursor.getDate() + 1)
    }
    weeks.push(week)
  }

  const totalDone = weeks.reduce(
    (sum, w) => sum + w.reduce((s, cell) => s + (cell.future ? 0 : cell.count), 0),
    0
  )

  return (
    <section className="paper rounded-2xl border border-line p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-bold text-ink">Task Activity</h3>
        <span className="text-xs font-medium text-muted tabular-nums">{totalDone} done (26w)</span>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-flex flex-col gap-1">
          {/* Month labels */}
          <div className="flex gap-[3px] pl-8 text-[10px] leading-none text-muted">
            {weeks.map((week, wi) => {
              const first = week[0].date
              const prevFirst = wi > 0 ? weeks[wi - 1][0].date : null
              const isNewMonth = prevFirst ? first.getMonth() !== prevFirst.getMonth() : false
              const showFirst = wi === 0 && weeks.slice(1, 3).every((w) => w[0].date.getMonth() === first.getMonth())
              const showMonth = showFirst || isNewMonth
              return (
                <div key={wi} style={{ width: 10, minWidth: 10 }} className="overflow-visible whitespace-nowrap">
                  {showMonth ? MONTHS[first.getMonth()] : ''}
                </div>
              )
            })}
          </div>

          <div className="flex gap-2">
            {/* Day-of-week labels (Mon, Wed, Fri) */}
            <div className="grid grid-rows-7 gap-[3px] text-[10px] leading-[10px] text-muted">
              <span style={{ height: 10 }} />
              <span style={{ height: 10 }}>Mon</span>
              <span style={{ height: 10 }} />
              <span style={{ height: 10 }}>Wed</span>
              <span style={{ height: 10 }} />
              <span style={{ height: 10 }}>Fri</span>
              <span style={{ height: 10 }} />
            </div>

            {/* 7-row contribution grid */}
            <div className="flex gap-[3px]">
              {weeks.map((week, wi) => (
                <div key={wi} className="grid grid-rows-7 gap-[3px]">
                  {week.map((cell) => {
                    if (cell.future) {
                      return <span key={cell.key} style={{ width: 10, height: 10 }} />
                    }
                    const isSelected = selected?.key === cell.key
                    return (
                      <button
                        key={cell.key}
                        type="button"
                        onClick={() => setSelected({ key: cell.key, count: cell.count })}
                        onMouseEnter={() => setSelected({ key: cell.key, count: cell.count })}
                        aria-label={`${cell.key}: ${cell.count} task(s) done`}
                        style={{ width: 10, height: 10, minWidth: 10, minHeight: 10, padding: 0 }}
                        className={`rounded-[2px] transition-transform active:scale-125 ${levelClass(cell.count)} ${
                          isSelected ? 'ring-1 ring-ink ring-offset-1 ring-offset-surface' : ''
                        }`}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-muted">
        <span className="tabular-nums">
          {selected
            ? `${selected.key}: ${selected.count} ${selected.count === 1 ? 'task' : 'tasks'} done`
            : 'Tap any square to see count'}
        </span>
        <div className="flex items-center gap-1">
          <span>Less</span>
          {[0, 1, 2, 4, 6].map((lvl) => (
            <span
              key={lvl}
              style={{ width: 10, height: 10 }}
              className={`inline-block rounded-[2px] ${levelClass(lvl)}`}
            />
          ))}
          <span>More</span>
        </div>
      </div>
    </section>
  )
}
