import { useMemo, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { DotsThreeVertical, Flame, Plus } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { addItem, toggleHabit } from '../../db/actions'
import type { Item } from '../../types'
import { formatShort, lastNDays, streakFrom, todayKey } from '../../lib/dates'
import { cn } from '../../lib/cn'
import { Card, SectionLabel } from '../ui/Card'
import { Input } from '../ui/Input'
import { TickButton } from '../ui/TickButton'
import { TypeMenu } from '../items/TypeMenu'

export function HabitsCard() {
  const { t } = useTranslation()
  const today = todayKey()
  const week = useMemo(() => lastNDays(7, today), [today])
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [menuHabit, setMenuHabit] = useState<Item | null>(null)

  const habits = useLiveQuery(async () => {
    const rows = await db.items.toArray()
    return rows
      .filter((item) => item.kind === 'habit' && !item.done)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  }, []) ?? []

  const logsQuery = useLiveQuery(() => db.habitLogs.toArray(), [])
  const logs = useMemo(() => logsQuery ?? [], [logsQuery])

  const datesByHabit = useMemo(() => {
    const map = new Map<number, Set<string>>()
    for (const log of logs) {
      const set = map.get(log.habitId) ?? new Set<string>()
      set.add(log.date)
      map.set(log.habitId, set)
    }
    return map
  }, [logs])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const clean = title.trim()
    if (!clean) return
    await addItem('habit', clean)
    setTitle('')
    setAdding(false)
  }

  return (
    <>
      <Card className="flex h-full flex-col rounded-none">
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div>
            <SectionLabel>{t('home.habits.section')}</SectionLabel>
            <h2 className="mt-2 font-display text-[19px] leading-tight">{t('home.habits.heading')}</h2>
          </div>
          <button
            type="button"
            onClick={() => setAdding((value) => !value)}
            aria-label={t('home.habits.addAria')}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-[2px] border border-line text-muted transition-colors hover:border-accent/50 hover:text-accent-text focus-ring"
          >
            <Plus size={15} weight="bold" />
          </button>
        </div>

        {habits.length === 0 && !adding ? (
          <div className="px-4 py-8 text-center">
            <Flame size={22} className="mx-auto text-line" />
            <p className="mt-2 text-sm text-muted">{t('home.habits.empty')}</p>
            <p className="mt-0.5 text-[11px] text-muted">{t('home.habits.emptyHint')}</p>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {habits.map((habit) => {
              const dates = datesByHabit.get(habit.id) ?? new Set<string>()
              const { streak } = streakFrom(dates, today)
              const tickedToday = dates.has(today)
              return (
                <li key={habit.id} className="flex items-center gap-3 px-4 py-3">
                  <TickButton
                    done={tickedToday}
                    label={t('home.habits.tickAria')}
                    tone="success"
                    onToggle={() => void toggleHabit(habit.id, today)}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] leading-snug text-ink">{habit.title}</p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        {week.map((day) => {
                          const on = dates.has(day)
                          return (
                            <span
                              key={day}
                              title={`${formatShort(day)}${on ? t('home.habits.tickTitle') : ''}`}
                              className={cn(
                                'h-[7px] w-[7px] rounded-[1px] transition-colors',
                                on ? 'bg-success' : 'bg-line/70',
                                day === today && 'ring-1 ring-accent/50 ring-offset-1 ring-offset-surface'
                              )}
                            />
                          )
                        })}
                      </div>
                      <span className="text-[10px] text-muted">{t('home.habits.week')}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 text-[12px] tabular-nums',
                        streak > 0 ? 'text-accent-text' : 'text-muted'
                      )}
                      title={t('home.habits.streak')}
                    >
                      <Flame size={13} weight={streak > 0 ? 'fill' : 'regular'} />
                      {streak}
                    </span>
                    <button
                      type="button"
                      onClick={() => setMenuHabit(habit)}
                      aria-label={t('home.habits.optionsAria')}
                      className="grid h-7 w-7 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-ring"
                    >
                      <DotsThreeVertical size={16} weight="bold" />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        {adding && (
          <form onSubmit={submit} className="flex items-center gap-2 border-t border-line px-4 py-3">
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={t('home.habits.placeholder')}
              autoFocus
              maxLength={120}
              className="h-10"
            />
            <button
              type="submit"
              disabled={!title.trim()}
              className="h-10 shrink-0 rounded-[2px] border border-accent bg-accent px-3 text-[13px] font-medium text-on-accent focus-ring disabled:opacity-40"
            >
              {t('home.habits.add')}
            </button>
          </form>
        )}
      </Card>

      <TypeMenu item={menuHabit} projects={[]} open={menuHabit != null} onClose={() => setMenuHabit(null)} />
    </>
  )
}
