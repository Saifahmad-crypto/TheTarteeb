import { useMemo, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { DotsThreeVertical, Flame, MoonStars, Pause, Plus } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { addItem, toggleHabit } from '../../db/actions'
import type { Item } from '../../types'
import { formatShort, lastNDays, todayKey } from '../../lib/dates'
import { habitStreaks, habitSchedule } from '../../lib/habits'
import { useSettings } from '../../hooks/useSettings'
import { useCompletionFeedback } from '../../hooks/useCompletionFeedback'
import { cn } from '../../lib/cn'
import { Card, SectionLabel } from '../ui/Card'
import { Input } from '../ui/Input'
import { TickButton } from '../ui/TickButton'
import { TypeMenu } from '../items/TypeMenu'

export function HabitsCard({ onOpenHabit }: { onOpenHabit?: (habitId: number) => void }) {
  const { t } = useTranslation()
  const today = todayKey()
  const week = useMemo(() => lastNDays(7, today), [today])
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [menuHabit, setMenuHabit] = useState<Item | null>(null)
  const { settings } = useSettings()
  const feedback = useCompletionFeedback()

  const data = useLiveQuery(async () => {
    const rows = await db.items.where('kind').equals('habit').toArray()
    const habits = rows
      .filter((item) => !item.done && !item.archived)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    const logs = habits.length
      ? await db.habitLogs.where('habitId').anyOf(habits.map((habit) => habit.id)).toArray()
      : []
    return { habits, logs }
  }, [])
  const habits = data?.habits ?? []
  const logs = useMemo(() => data?.logs ?? [], [data])

  const logsByHabit = useMemo(() => {
    const map = new Map<number, typeof logs>()
    for (const log of logs) {
      const list = map.get(log.habitId) ?? []
      list.push(log)
      map.set(log.habitId, list)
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
      <Card className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div>
            <SectionLabel>{t('home.habits.section')}</SectionLabel>
            <h2 className="mt-2 font-display text-[1.1875rem] font-semibold leading-tight">{t('home.habits.heading')}</h2>
          </div>
          <button
            type="button"
            onClick={() => setAdding((value) => !value)}
            aria-label={t('home.habits.addAria')}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line/70 bg-page/70 text-muted transition-colors hover:border-accent/50 hover:bg-accent-soft hover:text-accent-text focus-ring"
          >
            <Plus size={15} weight="bold" />
          </button>
        </div>

        {habits.length === 0 && !adding ? (
          <div className="px-4 py-8 text-center">
            <span className="mx-auto grid h-10 w-10 place-items-center rounded-full border border-line text-muted">
              <Flame size={18} />
            </span>
            <p className="mt-2 text-sm text-muted">{t('home.habits.empty')}</p>
            <p className="mt-0.5 label-text text-muted">{t('home.habits.emptyHint')}</p>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {habits.map((habit) => {
              const habitLogs = logsByHabit.get(habit.id) ?? []
              const streaks = habitStreaks(habit, habitLogs, { today, weekStartsOn: settings.weekStartsOn })
              const streak = streaks.current
              const tickedToday = habitLogs.some((log) => log.date === today && log.status !== 'skipped')
              const skippedToday = habitLogs.some((log) => log.date === today && log.status === 'skipped')
              const paused = habit.pausedUntil != null && habit.pausedUntil >= today
              const schedule = habitSchedule(habit)
              const target = habit.habitTargetPerWeek ?? 3
              return (
                <li key={habit.id} className="flex items-center gap-3 px-4 py-3">
                  <TickButton
                    done={tickedToday}
                    label={t('home.habits.tickAria')}
                    tone="success"
                    onToggle={async () => {
              const wasTicked = tickedToday
              await toggleHabit(habit.id, today)
              if (!wasTicked) feedback()
            }}
                  />
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onOpenHabit?.(habit.id)}
                      className="truncate text-sm leading-snug text-ink focus-ring rounded-xs text-left"
                    >
                      {habit.title}
                    </button>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1">
                        {week.map((day) => {
                          const log = habitLogs.find((entry) => entry.date === day)
                          const on = log?.status === 'done'
                          const skippedDay = log?.status === 'skipped'
                          return (
                            <span
                              key={day}
                              title={`${formatShort(day)}${on ? t('home.habits.tickTitle') : skippedDay ? t('habits.skipped') : ''}`}
                              className={cn(
                                'h-[7px] w-[7px] rounded-[1px] transition-colors',
                                on ? 'bg-success' : skippedDay ? 'bg-accent/40' : 'bg-line/70',
                                day === today && 'ring-1 ring-accent/50 ring-offset-1 ring-offset-surface'
                              )}
                            />
                          )
                        })}
                      </div>
                      {schedule === 'weekly' ? (
                        <span className="label-text tabular-nums text-muted">{t('habits.thisWeek', { done: streaks.thisWeek, target })}</span>
                      ) : (
                        <span className="label-text text-muted">{t('home.habits.week')}</span>
                      )}
                      {skippedToday && (
                        <span className="inline-flex items-center gap-0.5 label-text text-accent-text">
                          <MoonStars size={11} /> {t('habits.skipped')}
                        </span>
                      )}
                      {paused && (
                        <span className="inline-flex items-center gap-0.5 label-text text-muted">
                          <Pause size={11} /> {t('habits.pausedUntil', { date: formatShort(habit.pausedUntil!) })}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 text-xs tabular-nums',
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
              className="h-10 shrink-0 rounded-[2px] border border-accent bg-accent px-3 label-text font-medium text-on-accent focus-ring disabled:opacity-40"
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
