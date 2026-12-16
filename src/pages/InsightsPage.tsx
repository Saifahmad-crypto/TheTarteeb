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

/** Year-so-far recap (extras 6): this calendar year's focus, tasks and habits. */
function YearInReviewCard() {
  const { t } = useTranslation()
  const year = new Date().getFullYear().toString()
  const [copied, setCopied] = useState(false)
  const stats = useLiveQuery(async () => {
    const sessions = await db.sessions.toArray()
    const yearSessions = sessions.filter((s) => s.startedAt.startsWith(year))
    const focusMinutes = yearSessions
      .filter((s) => s.type === 'focus' && s.completed)
      .reduce((sum, s) => sum + s.durationMinutes, 0)
    const byCategory = new Map<string, number>()
    for (const s of yearSessions.filter((x) => x.type === 'focus' && x.completed)) {
      byCategory.set(s.category, (byCategory.get(s.category) ?? 0) + s.durationMinutes)
    }
    const topCategory = [...byCategory.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
    const items = await db.items.toArray()
    const tasksDone = items.filter(
      (i) => i.done && i.completedAt?.startsWith(year) && i.kind === 'task'
    ).length
    const ticks = await db.habitLogs.where('date').startsWith(year).count()
    return { hours: Math.round(focusMinutes / 60), tasksDone, ticks, topCategory }
  }, [year])

  if (!stats || (stats.hours === 0 && stats.tasksDone === 0 && stats.ticks === 0)) return null

  async function shareYearImage() {
    if (!stats) return
    const canvas = document.createElement('canvas')
    canvas.width = 1080
    canvas.height = 1080
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const rootStyle = getComputedStyle(document.documentElement)
    const triplet = (name: string, fallback: string) =>
      rootStyle.getPropertyValue(name).trim() || fallback
    const bg = `rgb(${triplet('--surface', '255 255 255')})`
    const ink = `rgb(${triplet('--text', '17 17 17')})`
    const accent = `rgb(${triplet('--accent-text', '196 30 47')})`
    const muted = `rgb(${triplet('--muted', '107 107 107')})`
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 1080, 1080)
    ctx.fillStyle = accent
    ctx.font = '600 34px Fraunces, serif'
    ctx.fillText('Tarteeb-e-Sukoon', 90, 130)
    ctx.fillStyle = ink
    ctx.font = '700 84px Fraunces, serif'
    ctx.fillText(t('insights.year.title'), 90, 260)
    ctx.font = '500 40px "DM Sans", sans-serif'
    ctx.fillStyle = muted
    ctx.fillText(`${year}`, 90, 325)
    const lines: Array<[string, string]> = [
      [t('insights.year.focusHours', { hours: stats.hours }), `${stats.hours}h`],
      [t('insights.year.tasksDone', { count: stats.tasksDone }), String(stats.tasksDone)],
      [t('insights.year.habitTicks', { count: stats.ticks }), String(stats.ticks)]
    ]
    let y = 470
    for (const [label, value] of lines) {
      ctx.fillStyle = ink
      ctx.font = '700 92px "DM Sans", sans-serif'
      ctx.fillText(value, 90, y)
      ctx.fillStyle = muted
      ctx.font = '400 38px "DM Sans", sans-serif'
      ctx.fillText(label, 90, y + 58)
      y += 190
    }
    if (stats.topCategory) {
      ctx.fillStyle = muted
      ctx.font = '400 36px "DM Sans", sans-serif'
      ctx.fillText(t('insights.year.topCategory', { name: stats.topCategory }), 90, y + 20)
    }
    ctx.fillStyle = muted
    ctx.font = '400 30px "DM Sans", sans-serif'
    ctx.fillText('Made with Tarteeb-e-Sukoon — fully offline', 90, 1010)

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) return
    const file = new File([blob], `tarteeb-year-${year}.png`, { type: 'image/png' })
    const canShare =
      typeof navigator !== 'undefined' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    if (canShare) {
      try {
        await navigator.share({ files: [file], title: file.name })
        return
      } catch {
        // fall through to download
      }
    }
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = file.name
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function shareYear() {
    const text = t('insights.year.shareText', { hours: stats!.hours, tasks: stats!.tasksDone })
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({ title: 'Tarteeb', text })
        return
      } catch {
        // fall through to copy
      }
    }
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <Card>
      <div className="px-4 py-4">
        <SectionLabel>{t('insights.year.title')}</SectionLabel>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="font-display text-[1.375rem] leading-tight">{stats.hours}h</p>
            <p className="label-text leading-relaxed text-muted">{t('insights.year.focusHours', { hours: stats.hours })}</p>
          </div>
          <div>
            <p className="font-display text-[1.375rem] leading-tight">{stats.tasksDone}</p>
            <p className="label-text leading-relaxed text-muted">{t('insights.year.tasksDone', { count: stats.tasksDone })}</p>
          </div>
          <div>
            <p className="font-display text-[1.375rem] leading-tight">{stats.ticks}</p>
            <p className="label-text leading-relaxed text-muted">{t('insights.year.habitTicks', { count: stats.ticks })}</p>
          </div>
        </div>
        {stats.topCategory && (
          <p className="mt-3 text-center label-text text-muted">
            {t('insights.year.topCategory', { name: stats.topCategory })}
          </p>
        )}
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => void shareYear()}
            className="focus-ring inline-flex min-h-[44px] items-center rounded-full border border-line px-3.5 text-sm font-medium text-ink transition-colors hover:border-accent/40 hover:text-accent-text"
          >
            {copied ? t('about.copied') : t('insights.year.share')}
          </button>
          <button
            type="button"
            onClick={() => void shareYearImage()}
            className="focus-ring inline-flex min-h-[44px] items-center rounded-full border border-accent bg-accent px-3.5 text-sm font-medium text-on-accent transition-colors hover:bg-accent-hover"
          >
            {t('insights.year.shareImage')}
          </button>
        </div>
      </div>
    </Card>
  )
}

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
    <div className="space-y-5">
      <div className="px-1">
        <SectionLabel>{t('insights.section')}</SectionLabel>
        <h1 className="mt-2 font-display text-[1.625rem] leading-tight">{t('insights.title')}</h1>
        <p className="mt-1 text-sm leading-relaxed text-muted">{t('insights.intro')}</p>
      </div>

      <YearInReviewCard />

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
