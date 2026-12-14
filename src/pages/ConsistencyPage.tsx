import { useState } from 'react'
import { EmptyState } from '../components/ui/EmptyState'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { X } from '@phosphor-icons/react'
import { db } from '../db/db'
import { getEveningReviewsThisWeek } from '../db/actions'
import { buildHeatmap, metricLabel, metricUnit, streakHelpText, type HeatmapMetric } from '../lib/heatmap'
import { useSettings } from '../hooks/useSettings'
import { todayKey } from '../lib/dates'
import { cn } from '../lib/cn'
import type { Page } from '../types'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { isModuleOn } from '../modules/registry'

const METRICS: HeatmapMetric[] = ['focus', 'tasks', 'habits', 'namaz', 'goal', 'guitar']

export function ConsistencyPage({ onNavigate: _onNavigate }: { onNavigate: (page: Page) => void }) {
  const { t } = useTranslation()
  const today = todayKey()
  const [metric, setMetric] = useState<HeatmapMetric>('focus')
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<{ date: string; value: number; hasData: boolean } | null>(null)

  const items = useLiveQuery(() => db.items.toArray(), []) ?? []
  const habitLogs = useLiveQuery(() => db.habitLogs.toArray(), []) ?? []
  const namazLogs = useLiveQuery(() => db.namazLogs.toArray(), []) ?? []
  const sessions = useLiveQuery(() => db.sessions.toArray(), []) ?? []
  const practiceLogs = useLiveQuery(() => db.practiceLogs.toArray(), []) ?? []
  const { settings } = useSettings()
  const reviewsThisWeek = useLiveQuery(() => getEveningReviewsThisWeek(today), [today]) ?? 0

  // Metric-level module gating (6–12 fix 10): namaz/guitar metrics follow
  // their modules; the page itself stays available via the insights module.
  const availableMetrics = METRICS.filter((m) => {
    if (m === 'namaz') return isModuleOn(settings.modules, 'namaz')
    if (m === 'guitar') return isModuleOn(settings.modules, 'guitar')
    return true
  })
  const activeMetric = availableMetrics.includes(metric) ? metric : availableMetrics[0]

  const data = buildHeatmap(
    { items, habitLogs, namazLogs, sessions, focusGoalHistory: settings.focusGoalHistory, practiceLogs },
    {
      metric: activeMetric,
      weekCount: 12,
      weekStartsOn: 1,
      today
    }
  )

  return (
    <>
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-4 px-4 pt-4">
          <div>
            <div className="label-text font-semibold uppercase tracking-label text-accent-text">
              {t('heatmap.title')}
            </div>
            <h2 className="mt-1 font-display text-xl leading-tight">{t('heatmap.title')}</h2>
            <p className="mt-0.5 label-text text-muted">{t('heatmap.subtitle')}</p>
          </div>
          <button
            type="button"
            onClick={() => void setOpen(true)}
            aria-label={t('heatmap.about', { metric: metricLabel(activeMetric, t) })}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted transition-colors hover:text-ink focus-ring"
          >
            <X size={16} />
          </button>
        </div>

        <div className="px-4 pb-6">
          <div className="flex gap-1 overflow-x-auto pb-2">
            {availableMetrics.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMetric(m)}
                className={cn(
                  'min-h-[44px] shrink-0 px-3 py-1.5 rounded-full border label-text font-medium transition-colors focus-ring',
                  activeMetric === m
                    ? 'border-accent bg-accent-soft text-accent-text'
                    : 'border-line text-muted hover:border-accent/50 hover:text-accent-text'
                )}
              >
                {metricLabel(m, t)}
              </button>
            ))}
          </div>

          <div className="mt-4 overflow-x-auto">
            <div className="flex min-w-max items-end gap-1">
              <div className="flex flex-col gap-1 mb-1">
                {['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'].map((dayKey) => (
                  <div key={dayKey} className="text-[0.6875rem] text-muted text-right w-4">
                    {t(`academics.weekdaysShort.${dayKey}`)}
                  </div>
                ))}
              </div>

              <div className="flex gap-0.5">
                {data.weeks.map((week) => (
                  <div key={week.weekStart} className="flex flex-col gap-0.5">
                    {week.days.map((day) => {
                      const intensity = day.intensity
                      const bgClass = cn(
                        'h-6 w-6 rounded-xs',
                        intensity === 0 ? 'bg-surface-2' : `bg-red-${intensity}`
                      )
                      return (
                        <button
                          key={day.date}
                          type="button"
                          onClick={() => setSelected({ date: day.date, value: day.value, hasData: day.hasData })}
                          aria-label={
                            day.hasData
                              ? t('heatmap.cellAria', {
                                  date: day.date,
                                  value: day.value,
                                  unit: metricUnit(activeMetric)
                                })
                              : t('heatmap.cellNoData', { date: day.date })
                          }
                          data-dense-target
                          className={cn(bgClass, selected?.date === day.date && 'ring-2 ring-accent')}
                        />
                      )
                    })}
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-1 ml-2">
                {data.weeks.map((week) => (
                  <div key={week.weekStart} className="text-[0.6875rem] text-muted">
                    {week.weekStart}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div className="h-4 w-4 rounded-xs bg-surface-2" />
              <span className="text-[0.6875rem] text-muted">{t('heatmap.noData')}</span>
              {[1, 2, 3, 4].map((level) => (
                <span key={level} className="flex items-center gap-1">
                  <div className={`h-4 w-4 rounded-xs bg-red-${level}`} />
                  <span className="text-[0.6875rem] text-muted">{level}</span>
                </span>
              ))}
            </div>

            {selected && (
              <div className="mt-3 rounded-xs border border-line bg-field/60 px-3 py-2 label-text text-ink" role="status">
                <span className="tabular-nums">{selected.date}</span>
                {' · '}
                {selected.hasData
                  ? t('heatmap.cellAria', { date: '', value: selected.value, unit: metricUnit(activeMetric) }).replace(/^:\s*/, '')
                  : t('heatmap.noData')}
              </div>
            )}
          </div>

          {data.totalValue === 0 && <EmptyState kind="consistency" onAction={() => { window.location.hash = '/'; }} />}

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xs border border-line bg-field/60 px-3 py-2.5">
              <p className="label-text text-muted">{t('heatmap.currentStreak')}</p>
              <p className="text-sm font-semibold text-ink">{data.currentStreak}</p>
            </div>
            <div className="rounded-xs border border-line bg-field/60 px-3 py-2.5">
              <p className="label-text text-muted">{t('heatmap.longestStreak')}</p>
              <p className="text-sm font-semibold text-ink">{data.longestStreak}</p>
            </div>
          </div>

          <p className="mt-2 label-text leading-relaxed text-muted">
            {streakHelpText(activeMetric, t)}
          </p>

          {isModuleOn(settings.modules, 'reviews') && (
            <div className="mt-4 rounded-xs border border-line bg-field/60 px-3 py-2.5">
              <p className="label-text text-muted">
                {t('heatmap.eveningReviewsThisWeek', { count: reviewsThisWeek })}
              </p>
            </div>
          )}
        </div>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={t('heatmap.title')}>
        <div className="space-y-3">
          <p className="label-text leading-relaxed text-muted">
            {t('heatmap.about', { metric: metricLabel(activeMetric, t) })}
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t('common.close')}
            </Button>
          </div>
        </div>
      </Modal>
      </>
  )
}
