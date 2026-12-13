import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { Archive, Check, MoonStars, Pause } from '@phosphor-icons/react'
import { db } from '../db/db'
import {
  archiveHabit,
  setHabitLogDay,
  setHabitPausedUntil,
  setHabitSchedule,
  toggleHabit,
  toggleHabitSkipped,
  unarchiveHabit
} from '../db/actions'
import { addDays, formatShort, todayKey } from '../lib/dates'
import { habitStreaks, habitSchedule } from '../lib/habits'
import { earnedStreakMilestones } from '../lib/celebrations'
import { useSettings } from '../hooks/useSettings'
import { cn } from '../lib/cn'
import { Card, SectionLabel } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { inputClass } from '../components/ui/Input'

const WEEKDAY_KEYS = ['su', 'mo', 'tu', 'we', 'th', 'fr', 'sa'] as const

export function HabitDetailPage({
  habitId,
  onBack
}: {
  habitId: number
  onBack: () => void
}) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const today = todayKey()
  const [noteDraft, setNoteDraft] = useState('')
  const [pauseDate, setPauseDate] = useState('')

  const habit = useLiveQuery(() => db.items.get(habitId), [habitId])
  const logs = useLiveQuery(() => db.habitLogs.where('habitId').equals(habitId).toArray(), [habitId]) ?? []

  const last30 = useMemo(
    () => Array.from({ length: 30 }, (_, i) => addDays(today, -(29 - i))),
    [today]
  )

  if (!habit) {
    return (
      <div className="space-y-4">
        <p className="label-text text-muted">{t('habits.notFound')}</p>
        <Button variant="ghost" onClick={onBack}>{t('common.back')}</Button>
      </div>
    )
  }

  const streaks = habitStreaks(habit, logs, { today, weekStartsOn: settings.weekStartsOn })
  const schedule = habitSchedule(habit)
  const logByDate = new Map(logs.map((log) => [log.date, log]))
  const pausedNow = habit.pausedUntil != null && habit.pausedUntil >= today

  function setLog(date: string, status: 'done' | 'skipped' | null, note = '') {
    void setHabitLogDay(habitId, date, status, note)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <SectionLabel>{t('habits.detail')}</SectionLabel>
          <h1 className="mt-1 truncate font-display text-[1.5rem] leading-tight">{habit.title}</h1>
          <p className="mt-0.5 label-text text-muted">
            {schedule === 'weekly'
              ? t('habits.scheduleWeekly', { count: habit.habitTargetPerWeek ?? 3 })
              : schedule === 'weekdays'
                ? t('habits.scheduleWeekdays')
                : t('habits.scheduleDaily')}
            {habit.archived ? ` · ${t('habits.archived')}` : ''}
            {pausedNow ? ` · ${t('habits.pausedUntil', { date: formatShort(habit.pausedUntil!) })}` : ''}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onBack}>{t('common.back')}</Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xs border border-line bg-field/60 px-2.5 py-2">
          <p className="label-text text-muted">{t('habits.currentStreak')}</p>
          <p className="text-sm font-semibold tabular-nums text-ink">{t('habits.days', { count: streaks.current })}</p>
        </div>
        <div className="rounded-xs border border-line bg-field/60 px-2.5 py-2">
          <p className="label-text text-muted">{t('habits.longestStreak')}</p>
          <p className="text-sm font-semibold tabular-nums text-ink">{t('habits.days', { count: streaks.longest })}</p>
        </div>
        <div className="rounded-xs border border-line bg-field/60 px-2.5 py-2">
          <p className="label-text text-muted">{t('habits.completion30')}</p>
          <p className="text-sm font-semibold tabular-nums text-ink">{streaks.completion30}%</p>
        </div>
      </div>
      <p className="label-text leading-relaxed text-muted">{t('habits.streakHelp')}</p>
      {earnedStreakMilestones(streaks.current).length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {earnedStreakMilestones(streaks.current).map((days) => (
            <span key={days} className="inline-flex min-h-[28px] items-center rounded-full border border-accent/40 bg-accent-soft px-2.5 label-text text-accent-text">
              {t('celebrations.chip', { days })}
            </span>
          ))}
        </div>
      )}

      {/* Mini heatmap (last 30 days) */}
      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('habits.last30')}</SectionLabel>
        </div>
        <div className="grid grid-cols-10 gap-1 px-4 py-3">
          {last30.map((day) => {
            const log = logByDate.get(day)
            const status = log?.status ?? 'none'
            return (
              <button
                key={day}
                type="button"
                onClick={() => {
                  if (day === today) void toggleHabit(habitId, day)
                  else setLog(day, status === 'done' ? null : 'done')
                }}
                aria-label={`${formatShort(day)}: ${status}`}
                className={cn(
                  'h-8 rounded-xs border label-text tabular-nums focus-ring',
                  status === 'done'
                    ? 'border-success/40 bg-success/20 text-success'
                    : status === 'skipped'
                      ? 'border-accent/40 bg-accent-soft text-accent-text'
                      : 'border-line text-muted'
                )}
              >
                {status === 'skipped' ? '◐' : status === 'done' ? '✓' : ''}
              </button>
            )
          })}
        </div>
        <p className="px-4 pb-3 label-text text-muted">{t('habits.legend')}</p>
      </Card>

      {/* Schedule + pause */}
      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('habits.schedule')}</SectionLabel>
        </div>
        <div className="space-y-3 px-4 py-3">
          <div className="flex flex-wrap gap-1.5">
            {(['daily', 'weekly', 'weekdays'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => void setHabitSchedule(habitId, { habitScheduleType: type })}
                aria-pressed={schedule === type}
                className={cn(
                  'min-h-[44px] rounded-full border px-3 label-text font-medium focus-ring',
                  schedule === type ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-muted hover:border-accent/50'
                )}
              >
                {type === 'daily' ? t('habits.everyDay') : type === 'weekly' ? t('habits.timesWeek') : t('habits.weekdays')}
              </button>
            ))}
          </div>

          {schedule === 'weekly' && (
            <div className="flex items-center gap-2">
              <span className="label-text text-muted">{t('habits.target')}</span>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5, 6, 7].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => void setHabitSchedule(habitId, { habitTargetPerWeek: count })}
                    aria-pressed={(habit.habitTargetPerWeek ?? 3) === count}
                    className={cn('h-10 w-10 rounded-full border label-text tabular-nums focus-ring', (habit.habitTargetPerWeek ?? 3) === count ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-muted')}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>
          )}

          {schedule === 'weekdays' && (
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAY_KEYS.map((key, dayIndex) => {
                const selected = (habit.habitWeekdays ?? [0, 1, 2, 3, 4, 5, 6]).includes(dayIndex)
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      const current = new Set(habit.habitWeekdays ?? [0, 1, 2, 3, 4, 5, 6])
                      if (current.has(dayIndex)) current.delete(dayIndex)
                      else current.add(dayIndex)
                      void setHabitSchedule(habitId, { habitWeekdays: [...current].sort((a, b) => a - b) })
                    }}
                    className={cn('min-h-[44px] rounded-full border px-3 label-text focus-ring', selected ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-muted')}
                  >
                    {t(`academics.weekdaysShort.${key}`)}
                  </button>
                )
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <span className="inline-flex items-center gap-1 label-text text-muted"><Pause size={13} /> {t('habits.pauseUntil')}</span>
            <input
              type="date"
              value={pauseDate}
              onChange={(event) => setPauseDate(event.target.value)}
              className="h-11 rounded-xs border border-field-line bg-field px-2 text-ink focus-ring"
            />
            <Button size="sm" variant="ghost" disabled={!pauseDate} onClick={() => void setHabitPausedUntil(habitId, pauseDate)}>
              {t('habits.pause')}
            </Button>
            {habit.pausedUntil && (
              <Button size="sm" variant="ghost" onClick={() => void setHabitPausedUntil(habitId, null)}>
                {t('habits.resume')}
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Last 30 days edit */}
      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('habits.editHistory')}</SectionLabel>
          <p className="mt-1 label-text text-muted">{t('habits.editHistoryHint')}</p>
        </div>
        <ul className="divide-y divide-line px-4 py-2">
          {[...last30].reverse().map((day) => {
            const log = logByDate.get(day)
            return (
              <li key={day} className="flex flex-wrap items-center gap-1.5 py-2">
                <span className="label-text tabular-nums text-muted">{formatShort(day)}</span>
                <button type="button" onClick={() => setLog(day, 'done', log?.note ?? '')} aria-pressed={log?.status === 'done'} className={cn('min-h-[44px] rounded-full border px-2.5 label-text focus-ring', log?.status === 'done' ? 'border-success/50 bg-success/10 text-success' : 'border-line text-muted')}>
                  <Check size={12} /> {t('habits.done')}
                </button>
                <button type="button" onClick={() => toggleHabitSkipped(habitId, day)} aria-pressed={log?.status === 'skipped'} className={cn('min-h-[44px] rounded-full border px-2.5 label-text focus-ring', log?.status === 'skipped' ? 'border-accent/50 bg-accent-soft text-accent-text' : 'border-line text-muted')}>
                  <MoonStars size={12} /> {t('habits.skipped')}
                </button>
                <span className="min-w-0 flex-1 truncate label-text text-muted">{log?.note ?? ''}</span>
              </li>
            )
          })}
        </ul>
      </Card>

      {/* Note for today */}
      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('habits.noteToday')}</SectionLabel>
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            const log = logByDate.get(today)
            void setHabitLogDay(habitId, today, log?.status ?? 'done', noteDraft)
            setNoteDraft('')
          }}
          className="flex items-center gap-2 px-4 py-3"
        >
          <input
            value={noteDraft}
            onChange={(event) => setNoteDraft(event.target.value)}
            placeholder={t('habits.notePlaceholder')}
            maxLength={200}
            className={inputClass('h-11 min-w-0 flex-1')}
          />
          <Button type="submit" disabled={!noteDraft.trim()}>{t('common.save')}</Button>
        </form>
      </Card>

      {/* Archive */}
      <Card>
        <div className="px-4 py-3">
          {habit.archived ? (
            <Button variant="ghost" onClick={() => void unarchiveHabit(habitId)}>{t('habits.unarchive')}</Button>
          ) : (
            <Button variant="ghost" onClick={() => void archiveHabit(habitId)}>
              <Archive size={14} /> {t('habits.archive')}
            </Button>
          )}
          <p className="mt-1 label-text leading-relaxed text-muted">{t('habits.archiveHint')}</p>
        </div>
      </Card>
    </div>
  )
}
