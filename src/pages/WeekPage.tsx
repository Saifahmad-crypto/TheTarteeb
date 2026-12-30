import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CaretLeft,
  CaretRight,
  ChartBar,
  Check,
  CheckCircle,
  Flame,
  Printer,
  PushPin,
  WarningCircle
} from '@phosphor-icons/react'
import { useSettings } from '../hooks/useSettings'
import { isModuleOn } from '../modules/registry'
import { useWeeklyStats } from '../hooks/useWeeklyStats'
import { addDays, formatShort, todayKey } from '../lib/dates'
import {
  formatDelta,
  formatMinutes,
  formatRange,
  startOfWeek,
  weekdayLong
} from '../lib/stats'
import { plural } from '../lib/intl'
import { cn } from '../lib/cn'
import { Card, SectionLabel } from '../components/ui/Card'
import { NamazWeekSection } from '../features/namaz/NamazWeekSection'
import { WeeklyShareCard } from '../features/week/WeeklyShareCard'
import { db } from '../db/db'
import { useRamadan } from '../features/ramadan/useRamadan'
import { useLiveQuery } from 'dexie-react-hooks'
import { useAnimatedNumber } from '../hooks/useAnimatedNumber'
import { moveReviewGoal, setReviewGoalDone } from '../db/weeklyReview'

function AnimatedMinutes({ minutes }: { minutes: number }) {
  const animated = useAnimatedNumber(minutes)
  return <>{formatMinutes(animated)}</>
}
import type { Page } from '../types'

function WeeklyGoalsSection({ weekStart, onNavigate }: { weekStart: string; onNavigate?: (page: Page) => void }) {
  const { t } = useTranslation()
  const review = useLiveQuery(() => db.weeklyReviews.get(weekStart), [weekStart])
  const goals = review?.goals ?? []
  return (
    <Card>
      <div className="px-4 py-4">
        <SectionLabel>{t('weeklyReview.weekGoalsTitle')}</SectionLabel>
        {review?.completedAt && (
          <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-success" role="status">
            <CheckCircle size={16} weight="fill" className="shrink-0" aria-hidden="true" />
            {t('week.reviewDone')}
          </p>
        )}
        {goals.length === 0 ? (
          <p className="mt-2 text-xs leading-relaxed text-muted">{t('weeklyReview.weekGoalsEmpty')}</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {goals.map((goal) => (
              <li key={goal.id} className="flex min-h-[44px] items-center gap-2">
                <input
                  type="checkbox"
                  checked={goal.done}
                  onChange={(event) => void setReviewGoalDone(weekStart, goal.id, event.target.checked)}
                  aria-label={goal.text}
                  className="h-5 w-5 shrink-0 accent-[rgb(var(--accent))]"
                />
                <span className={goal.done ? 'text-sm text-muted line-through' : 'text-sm text-ink'}>{goal.text}</span>
                <span className="ml-auto flex shrink-0 items-center">
                  <button
                    type="button"
                    aria-label={t('week.goalMoveUp')}
                    onClick={() => void moveReviewGoal(weekStart, goal.id, -1)}
                    className="focus-ring grid h-11 w-9 place-items-center rounded-xs text-muted transition-colors hover:text-ink"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={t('week.goalMoveDown')}
                    onClick={() => void moveReviewGoal(weekStart, goal.id, 1)}
                    className="focus-ring grid h-11 w-9 place-items-center rounded-xs text-muted transition-colors hover:text-ink"
                  >
                    ↓
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          onClick={() => onNavigate?.('weeklyReview')}
          className="focus-ring mt-2 inline-flex min-h-[44px] items-center label-text font-medium text-accent-text"
        >
          {t('weeklyReview.openReview')}
        </button>
      </div>
    </Card>
  )
}

function RamadanWeekLine({ weekStart, weekEnd }: { weekStart: string; weekEnd: string }) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const ramadanActive = useRamadan().active
  const days = useLiveQuery(() => db.ramadanDays.toArray(), []) ?? []
  if (!ramadanActive || !settings.ramadan.weeklyIncludeRamadan) return null
  const inWeek = days.filter((day) => day.date >= weekStart && day.date <= weekEnd)
  if (inWeek.length === 0) return null
  const fasts = inWeek.filter((day) => day.fast === 'fasting').length
  const pages = inWeek.reduce((sum, day) => sum + day.quranPages, 0)
  const taraweeh = inWeek.filter((day) => day.taraweeh != null && day.taraweeh !== 'none').length
  return (
    <p className="mt-2 label-text leading-relaxed text-muted">
      {t('ramadan.summarySection')} · {t('summary.ramadan', { fasts, pages, taraweeh })}
    </p>
  )
}

function ScheduledLine({ weekStart, weekEnd }: { weekStart: string; weekEnd: string }) {
  const { t } = useTranslation()
  const items = useLiveQuery(() => db.items.toArray(), []) ?? []
  const inWeek = items.filter((item) => {
    const day = item.scheduledStart?.slice(0, 10)
    return day != null && day >= weekStart && day <= weekEnd
  })
  if (inWeek.length === 0) return null
  const done = inWeek.filter((item) => item.done).length
  return (
    <p className="mt-2 label-text text-muted">
      {t('week.scheduledLine', { done, total: inWeek.length })}
    </p>
  )
}

export function WeekPage({ onNavigate }: { onNavigate?: (page: Page) => void }) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const [offset, setOffset] = useState(0)
  const [showDetails, setShowDetails] = useState(false)
  const base = startOfWeek(todayKey(), settings.weekStartsOn)
  const weekStart = addDays(base, offset * 7)
  const stats = useWeeklyStats(weekStart, settings)
  const printReview = useLiveQuery(() => db.weeklyReviews.get(weekStart), [weekStart])
  const printTasksDone = useLiveQuery(async () => {
    const rows = await db.items.where('completedAt').between(`${weekStart}T00:00:00`, `${addDays(weekStart, 7)}T00:00:00`, true, false).toArray()
    return rows.filter((i) => i.done).length
  }, [weekStart])

  if (!stats) {
    return (
      <Card>
        <div className="px-4 py-10 text-center">
          <p className="text-sm text-muted">{t('week.loading')}</p>
        </div>
      </Card>
    )
  }

  const hasFocus = stats.currentMinutes > 0
  const maxDay = Math.max(1, ...stats.daily.map((day) => day.minutes))
  const headerLabel =
    offset === 0
      ? t('week.thisWeek')
      : offset === -1
        ? t('week.lastWeek')
        : plural('week.weeksAgo', Math.abs(offset))

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex items-center justify-between gap-3 px-3 py-3">
          <button
            type="button"
            onClick={() => setOffset((value) => value - 1)}
            aria-label={t('week.prevWeek')}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-[2px] border border-line text-muted transition-colors hover:border-accent/40 hover:text-accent-text focus-ring"
          >
            <CaretLeft size={16} />
          </button>
          <div className="min-w-0 text-center">
            <p className="label-text font-semibold uppercase tracking-label text-muted">
              {headerLabel}
            </p>
            <p className="mt-1 label-text tabular-nums text-ink">
              {formatRange(stats.range.start, stats.range.end)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOffset((value) => Math.min(0, value + 1))}
            disabled={offset >= 0}
            aria-label={t('week.nextWeek')}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-[2px] border border-line text-muted transition-colors hover:border-accent/40 hover:text-accent-text focus-ring disabled:opacity-30"
          >
            <CaretRight size={16} />
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            aria-label={t('home.todayThree.print')}
            className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-[2px] border border-line text-muted transition-colors hover:border-accent/40 hover:text-accent-text"
          >
            <Printer size={16} />
          </button>
        </div>
        {offset !== 0 && (
          <button
            type="button"
            onClick={() => setOffset(0)}
            className="w-full border-t border-line py-2 label-text uppercase tracking-label text-accent-text transition-colors hover:bg-accent-soft focus-ring"
          >
            {t('week.backToThisWeek')}
          </button>
        )}
      </Card>

      <Card className="rounded-xs">
        <div className="px-4 pt-4">
          <SectionLabel>{t('week.focusSection')}</SectionLabel>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
            <p className="font-display text-[38px] font-bold leading-none tracking-[-0.04em]">
              <AnimatedMinutes minutes={stats.currentMinutes} />
            </p>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 label-text tabular-nums',
                stats.delta > 0
                  ? 'border-success/40 bg-success/[0.07] text-success'
                  : stats.delta < 0
                    ? 'border-danger/35 bg-danger/[0.06] text-danger'
                    : 'border-line text-muted'
              )}
            >
              {formatDelta(stats.delta)} <span className="label-text text-label">{t('week.vsLastWeek')}</span>
            </span>
          </div>
          <p className="mt-2 label-text text-muted">
            {stats.previousMinutes > 0
              ? t('week.previousHad', { minutes: formatMinutes(stats.previousMinutes) })
              : t('week.noPrevious')}
          </p>
        </div>

        {stats.focusProject && (
          <div className="mt-4 border-t border-line px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex min-w-0 items-center gap-1.5 label-text text-ink">
                <PushPin size={12} weight="fill" className="shrink-0 text-accent-text" />
                <span className="truncate">{stats.focusProject.title}</span>
              </span>
              <span className="shrink-0 label-text tabular-nums text-muted">
                {formatMinutes(stats.focusSplit.focus)}
              </span>
            </div>
            <div className="mt-2 flex h-2 overflow-hidden rounded-[1px] bg-surface-2">
              <span
                className="bg-accent"
                style={{
                  width: `${
                    stats.currentMinutes > 0
                      ? Math.round((stats.focusSplit.focus / stats.currentMinutes) * 100)
                      : 0
                  }%`
                }}
              />
              <span className="flex-1 bg-line" />
            </div>
            <p className="mt-1.5 label-text text-muted">
              {t('week.focusProjectSplit', {
                focus: formatMinutes(stats.focusSplit.focus),
                other: formatMinutes(stats.focusSplit.other)
              })}
            </p>
          </div>
        )}
      </Card>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => setShowDetails((v) => !v)}
          className="inline-flex min-h-[40px] items-center rounded-full border border-accent/40 bg-accent-soft px-4 py-1.5 text-xs font-semibold text-accent-text transition hover:bg-accent/15 focus-ring"
        >
          {showDetails ? 'Hide daily breakdown' : 'Show daily breakdown & details'}
        </button>
      </div>

      {showDetails && (
        <>
      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('week.dailySection')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('week.dailyHeading')}</h2>
        </div>
        {!hasFocus ? (
          <div className="px-4 py-8 text-center">
            <ChartBar size={22} className="mx-auto text-line" />
            <p className="mt-2 text-sm text-muted">{t('week.dailyEmpty')}</p>
            <p className="mt-0.5 label-text text-muted">{t('week.dailyEmptyHint')}</p>
          </div>
        ) : (
          <div className="px-3 pb-2 pt-4">
            <svg viewBox="0 0 340 150" className="h-auto w-full" role="img" aria-label={t('week.chartAria')}>
              {stats.daily.map((day, index) => {
                const barHeight = (day.minutes / maxDay) * 96
                const x = 12 + index * 46
                const y = 118 - barHeight
                const best = index === stats.bestIndex
                return (
                  <g key={day.key}>
                    <rect
                      x={x}
                      y={y}
                      width={26}
                      height={Math.max(2, barHeight)}
                      rx={1}
                      fill={best ? 'rgb(var(--accent))' : 'rgb(var(--chart-bar))'}
                    >
                      <title>
                        {weekdayLong(day.key)}: {formatMinutes(day.minutes)}
                      </title>
                    </rect>
                    {day.minutes > 0 && (
                      <text
                        x={x + 13}
                        y={y - 4}
                        textAnchor="middle"
                        fontSize={8}
                        fill={best ? 'rgb(var(--accent-text))' : 'rgb(var(--muted))'}
                      >
                        {day.minutes}
                      </text>
                    )}
                    <text
                      x={x + 13}
                      y={139}
                      textAnchor="middle"
                      fontSize={9}
                      fill={best ? 'rgb(var(--accent-text))' : 'rgb(var(--muted))'}
                      fontWeight={best ? 700 : 400}
                    >
                      {day.label}
                    </text>
                  </g>
                )
              })}
            </svg>
            <p className="px-1 pb-1 label-text text-muted">{t('week.chartNote')}</p>
          </div>
        )}
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('week.categorySection')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('week.categoryHeading')}</h2>
        </div>
        {!hasFocus ? (
          <div className="px-4 py-8 text-center text-sm text-muted">{t('week.categoryEmpty')}</div>
        ) : (
          <ul className="mt-4 space-y-3 px-4 pb-4">
            {stats.categories.map((category, index) => (
              <li key={category.category}>
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="min-w-0 truncate text-ink">{category.category}</span>
                  <span className="shrink-0 tabular-nums text-muted">
                    {formatMinutes(category.minutes)} · {category.percent}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-[1px] bg-surface-2">
                  <div
                    className="h-full bg-accent"
                    style={{ width: `${category.percent}%`, opacity: index === 0 ? 1 : Math.max(0.45, 1 - index * 0.15) }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <div>
            <SectionLabel>{t('week.doneSection')}</SectionLabel>
            <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('week.doneHeading')}</h2>
          </div>
          <span className="font-display text-[1.625rem] leading-none text-accent-text">{stats.doneCount}</span>
        </div>
        {stats.doneGroups.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <CheckCircle size={22} className="mx-auto text-line" />
            <p className="mt-2 text-sm text-muted">{t('week.doneEmpty')}</p>
            <p className="mt-0.5 label-text text-muted">{t('week.doneEmptyHint')}</p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-line border-t border-line">
            {stats.doneGroups.map((group) => (
              <div key={group.key} className="px-4 py-3">
                <p className="label-text font-semibold uppercase tracking-label text-muted">
                  {weekdayLong(group.key)} · {formatShort(group.key)}
                </p>
                <ul className="mt-2 space-y-1.5">
                  {group.items.map((item) => (
                    <li key={item.id} className="flex items-center gap-2 label-text text-ink">
                      <Check size={12} weight="bold" className="shrink-0 text-success" />
                      <span className="min-w-0 truncate">{item.title}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>

      {isModuleOn(settings.modules, 'namaz') && <NamazWeekSection days={stats.range.days} today={todayKey()} />}

      <WeeklyShareCard onNavigate={(page) => onNavigate?.(page as Page)} />

      {onNavigate && (
        <button
          type="button"
          onClick={() => onNavigate('consistency')}
          className="flex min-h-[44px] w-full items-center justify-between gap-3 border border-line rounded-sm bg-surface px-4 py-3 text-left transition-colors hover:border-accent/40 focus-ring"
        >
          <span className="label-text font-semibold uppercase tracking-label text-ink">
            {t('heatmap.title')}
          </span>
          <span className="label-text text-muted">{t('heatmap.subtitle')}</span>
        </button>
      )}

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('week.habitsSection')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('week.habitsHeading')}</h2>
        </div>
        {stats.habits.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-muted">{t('week.habitsEmpty')}</div>
        ) : (
          <ul className="mt-4 divide-y divide-line border-t border-line">
            {stats.habits.map((habit) => (
              <li key={habit.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 truncate label-text text-ink">{habit.title}</p>
                  <span
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1 label-text tabular-nums',
                      habit.streak > 0 ? 'text-accent-text' : 'text-muted'
                    )}
                  >
                    <Flame size={12} weight={habit.streak > 0 ? 'fill' : 'regular'} />
                    {plural('week.habitDays', habit.streak)}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-[1px] bg-surface-2">
                    <div className="h-full bg-accent" style={{ width: `${habit.percent}%` }} />
                  </div>
                  <span className="w-[64px] shrink-0 text-right label-text tabular-nums text-muted">
                    {habit.ticked}/7 · {habit.percent}%
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('week.stuckSection')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('week.stuckHeading')}</h2>
        </div>
        {stats.stuck.length === 0 ? (
          <div className="px-4 py-7 text-center">
            <p className="flex items-center justify-center gap-1.5 text-xs text-success">
              <CheckCircle size={15} weight="fill" /> {t('week.stuckEmpty')}
            </p>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-line border-t border-line">
            {stats.stuck.map((project) => (
              <li key={project.id} className="flex items-center gap-2.5 px-4 py-3">
                <WarningCircle size={15} className="shrink-0 text-accent-text" />
                <p className="min-w-0 flex-1 truncate label-text text-ink">{project.title}</p>
                <span className="shrink-0 label-text tabular-nums text-danger">{plural('week.stuckDays', project.days)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="border-accent/25 bg-accent-soft/60">
        <div className="px-4 py-4">
          <SectionLabel>{t('week.summarySection')}</SectionLabel>
          <p className="mt-2 label-text leading-relaxed text-ink">{stats.summary}</p>
          <ScheduledLine weekStart={stats.range.start} weekEnd={stats.range.end} />
          {isModuleOn(settings.modules, 'ramadan') && <RamadanWeekLine weekStart={stats.range.start} weekEnd={stats.range.end} />}
          <p className="mt-2 label-text uppercase tracking-label text-label">
            {t('week.summaryFooter', {
              day: settings.weekStartsOn === 1 ? t('week.monday') : t('week.sunday')
            })}
          </p>
        </div>
      </Card>

      {isModuleOn(settings.modules, 'reviews') && <WeeklyGoalsSection weekStart={stats.range.start} onNavigate={onNavigate} />}

        </>
      )}

      {/* Print-only weekly summary (extras 9-adjacent): clean page for paper. */}
      <div id="week-print" className="hidden print:block" aria-hidden="true">
        <h1>{t('week.thisWeek')} · {formatRange(stats.range.start, stats.range.end)}</h1>
        <p>{t('week.focusSection')}: {formatMinutes(stats.currentMinutes)}</p>
        <p>{t('week.printTasks')}: {printTasksDone ?? 0}</p>
        <h2>{t('week.dailySection')}</h2>
        <ul>
          {stats.daily.map((day) => (
            <li key={day.key}>
              {day.label}: {formatMinutes(day.minutes)}
            </li>
          ))}
        </ul>
        {printReview?.goals?.length ? (
          <>
            <h2>{t('weeklyReview.weekGoalsTitle')}</h2>
            <ul>
              {printReview.goals.map((goal) => (
                <li key={goal.id}>
                  {goal.done ? '☑' : '☐'} {goal.text}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <p>{stats.summary}</p>
      </div>
    </div>
  )
}
