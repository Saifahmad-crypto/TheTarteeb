import { useMemo, useState } from 'react'
import { EmptyState } from '../components/ui/EmptyState'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { db } from '../db/db'
import { useSettings } from '../hooks/useSettings'
import { todayKey } from '../lib/dates'
import { buildInsights, type InsightsRange } from '../lib/insights'
import { cn } from '../lib/cn'
import { Card, SectionLabel } from '../components/ui/Card'
import { useAnimatedNumber } from '../hooks/useAnimatedNumber'

function AnimatedMinutesLabel({ minutes }: { minutes: number }) {
  const animated = useAnimatedNumber(minutes)
  return <span className="tabular-nums text-muted">{animated}m</span>
}

const RANGES: Array<{ key: InsightsRange; labelKey: string }> = [
  { key: '4w', labelKey: 'insights.range4w' },
  { key: '12w', labelKey: 'insights.range12w' },
  { key: 'all', labelKey: 'insights.rangeAll' }
]

const WEEKDAYS = ['weekdaySun', 'weekdayMon', 'weekdayTue', 'weekdayWed', 'weekdayThu', 'weekdayFri', 'weekdaySat'] as const

export function InsightsPage() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const today = todayKey()
  const [range, setRange] = useState<InsightsRange>('4w')

  const sessionsQuery = useLiveQuery(() => db.sessions.toArray(), [])
  const itemsQuery = useLiveQuery(() => db.items.toArray(), [])
  const namazQuery = useLiveQuery(() => db.namazLogs.toArray(), [])
  const sessions = useMemo(() => sessionsQuery ?? [], [sessionsQuery])
  const items = useMemo(() => itemsQuery ?? [], [itemsQuery])
  const namazLogs = useMemo(() => namazQuery ?? [], [namazQuery])

  const cards = useMemo(
    () =>
      buildInsights(
        { sessions, items, namazLogs, today },
        range,
        settings.insights.includeNamaz
      ),
    [sessions, items, namazLogs, today, range, settings.insights.includeNamaz]
  )

  const weekdayLabel = (day: number) => t(`insights.${WEEKDAYS[day]}`)

  function renderBody(card: (typeof cards)[number]) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const d = card.data as Record<string, any>
    switch (card.id) {
      case 'bestTime': {
        const histogram = (d.histogram ?? []) as Array<{ hour: number; minutes: number }>
        const max = Math.max(1, ...histogram.map((h) => h.minutes))
        return (
          <div>
            <p className="text-sm leading-relaxed text-ink">
              {card.ready
                ? t('insights.bestTimeText', { from: d.bestHour, to: (Number(d.bestHour) + 1) % 24 })
                : t('insights.needsMore', { have: card.have, need: card.minimum })}
            </p>
            <div className="mt-2 flex items-end gap-0.5" aria-hidden="true">
              {histogram.map((bucket) => (
                <span key={bucket.hour} className="flex-1 rounded-t-xs bg-accent" style={{ height: `${Math.max(2, (bucket.minutes / max) * 48)}px`, opacity: bucket.hour === d.bestHour ? 1 : 0.35 }} />
              ))}
            </div>
          </div>
        )
      }
      case 'bestWeekday':
        return (
          <p className="text-sm leading-relaxed text-ink">
            {card.ready
              ? t('insights.bestWeekdayText', {
                  focusDay: weekdayLabel(Number(d.bestFocusWeekday)),
                  taskDay: weekdayLabel(Number(d.bestTasksWeekday))
                })
              : t('insights.needsMore', { have: card.have, need: card.minimum })}
          </p>
        )
      case 'sessionLength':
        return (
          <p className="text-sm leading-relaxed text-ink">
            {card.ready
              ? t('insights.sessionText', { avg: d.average, finished: d.finished, total: d.total })
              : t('insights.needsMore', { have: card.have, need: card.minimum })}
          </p>
        )
      case 'categories': {
        const categories = (d.categories ?? []) as Array<{ name: string; minutes: number }>
        const max = Math.max(1, ...categories.map((c) => c.minutes))
        return categories.length === 0 ? (
          <p className="text-sm text-muted">{t('insights.categoriesEmpty')}</p>
        ) : (
          <ul className="space-y-1.5">
            {categories.slice(0, 4).map((category) => (
              <li key={category.name}>
                <div className="flex items-center justify-between label-text">
                  <span className="truncate text-ink">{category.name}</span>
                  <AnimatedMinutesLabel minutes={category.minutes} />
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
                  <div className="h-full bg-accent" style={{ width: `${(category.minutes / max) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )
      }
      case 'plannedDone':
        return (
          <p className="text-sm leading-relaxed text-ink">
            {card.ready
              ? t('insights.plannedText', { done: d.done, total: d.scheduled, share: d.share })
              : t('insights.needsMore', { have: card.have, need: card.minimum })}
          </p>
        )
      case 'taskFlow':
        return (
          <p className="text-sm leading-relaxed text-ink">
            {card.ready
              ? t('insights.flowText', { avg: d.avgDays, waiting: d.waiting })
              : t('insights.needsMore', { have: card.have, need: card.minimum })}
          </p>
        )
      case 'namaz': {
        const byStatus = (d.byStatus ?? {}) as Record<string, number>
        return (
          <p className="text-sm leading-relaxed text-ink">
            {card.ready
              ? t('insights.namazText', {
                  ontime: byStatus.ontime ?? 0,
                  jamaat: byStatus.jamaat ?? 0,
                  qaza: byStatus.qaza ?? 0,
                  waqt: d.topPrayer ? t(`namaz.prayers.${d.topPrayer}`, String(d.topPrayer)) : ''
                })
              : t('insights.needsMore', { have: card.have, need: card.minimum })}
          </p>
        )
      }
      default:
        return null
    }
  }

  const titles: Record<string, string> = {
    bestTime: 'insights.bestTimeTitle',
    bestWeekday: 'insights.bestWeekdayTitle',
    sessionLength: 'insights.sessionTitle',
    categories: 'insights.categoriesTitle',
    plannedDone: 'insights.plannedTitle',
    taskFlow: 'insights.flowTitle',
    namaz: 'insights.namazTitle'
  }

  return (
    <div className="space-y-4">
      <div className="px-1">
        <SectionLabel>{t('insights.section')}</SectionLabel>
        <h1 className="mt-2 font-display text-[1.625rem] leading-tight">{t('insights.title')}</h1>
        <p className="mt-1 text-sm leading-relaxed text-muted">{t('insights.intro')}</p>
      </div>

      <div className="flex gap-1 overflow-x-auto" role="group" aria-label={t('insights.range')}>
        {RANGES.map((entry) => (
          <button
            key={entry.key}
            type="button"
            onClick={() => setRange(entry.key)}
            aria-pressed={range === entry.key}
            className={cn('min-h-[44px] shrink-0 rounded-full border px-3 label-text font-medium focus-ring', range === entry.key ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-muted hover:border-accent/50')}
          >
            {t(entry.labelKey)}
          </button>
        ))}
      </div>

      {!cards.some((card) => card.ready) && (
        <Card>
          <EmptyState kind="insights" />
        </Card>
      )}

      <div className="space-y-3">
        {cards.map((card) => (
          <Card key={card.id}>
            <div className="px-4 py-3">
              <p className="label-text font-semibold uppercase tracking-label text-label">
                {t(titles[card.id] ?? card.id)}
              </p>
              <div className="mt-2">{renderBody(card)}</div>
            </div>
          </Card>
        ))}
      </div>

      <div className="flex min-h-[44px] items-center justify-between gap-3 px-1">
        <span className="label-text text-ink">{t('insights.includeNamaz')}</span>
        <button
          type="button"
          role="switch"
          aria-checked={settings.insights.includeNamaz}
          aria-label={t('insights.includeNamaz')}
          onClick={() => void updateSettings({ insights: { includeNamaz: !settings.insights.includeNamaz } })}
          className={cn('relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-ring', settings.insights.includeNamaz ? 'bg-accent' : 'bg-line')}
        >
          <span className={cn('block h-4 w-4 rounded-full bg-on-accent shadow-sm transition-transform', settings.insights.includeNamaz ? 'translate-x-[24px]' : 'translate-x-0.5')} />
        </button>
      </div>
    </div>
  )
}
