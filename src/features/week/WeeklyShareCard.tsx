import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { Share } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { todayKey, addDays } from '../../lib/dates'
import { startOfWeek } from '../../lib/stats'
import { computeDayPrayers } from '../namaz/prayer'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { ShareCardCanvas } from '../../components/share/ShareCardCanvas'
import { cn } from '../../lib/cn'
import { useSettings } from '../../hooks/useSettings'
import { useRamadan } from '../ramadan/useRamadan'
import { isModuleOn } from '../../modules/registry'

export function WeeklyShareCard({ onNavigate: _onNavigate }: { onNavigate: (page: string) => void }) {
  const { t } = useTranslation()
  const today = todayKey()
  const [shareOpen, setShareOpen] = useState(false)
  const [optionsOpen, setOptionsOpen] = useState(false)

  const items = useLiveQuery(() => db.items.toArray(), []) ?? []
  const { settings, updateSettings } = useSettings()
  const [showGuitar, setShowGuitar] = useState(settings.shareCard.guitarMinutes)
  const guitarSessions = useLiveQuery(() => db.sessions.toArray(), []) ?? []
  const guitarLogs = useLiveQuery(() => db.practiceLogs.toArray(), []) ?? []
  const ramadanActive = useRamadan().active
  const ramadanDays = useLiveQuery(() => db.ramadanDays.toArray(), []) ?? []
  const [showRamadan, setShowRamadan] = useState(settings.ramadan.shareIncludeRamadan)

  const weekStart = startOfWeek(today, settings.weekStartsOn)
  const weekEnd = addDays(weekStart, 6)
  const prevStart = addDays(weekStart, -7)
  const prevEnd = addDays(weekStart, -1)

  // Calculate week stats from real sessions and items.
  const weekItems = items.filter(
    (item) => item.completedAt && item.completedAt.slice(0, 10) >= weekStart && item.completedAt.slice(0, 10) <= weekEnd
  )

  const weekSessions = guitarSessions.filter(
    (s) =>
      s.type === 'focus' &&
      s.completed &&
      s.startedAt.slice(0, 10) >= weekStart &&
      s.startedAt.slice(0, 10) <= weekEnd
  )
  const totalFocusMinutes = weekSessions.reduce((sum, s) => sum + s.durationMinutes, 0)
  const prevMinutes = guitarSessions
    .filter(
      (s) =>
        s.type === 'focus' &&
        s.completed &&
        s.startedAt.slice(0, 10) >= prevStart &&
        s.startedAt.slice(0, 10) <= prevEnd
    )
    .reduce((sum, s) => sum + s.durationMinutes, 0)
  const focusChangePercent =
    prevMinutes > 0
      ? Math.round(((totalFocusMinutes - prevMinutes) / prevMinutes) * 100)
      : totalFocusMinutes > 0
        ? 100
        : 0

  const byCategory = new Map<string, number>()
  const byDay = new Map<string, number>()
  for (const s of weekSessions) {
    byCategory.set(s.category, (byCategory.get(s.category) ?? 0) + s.durationMinutes)
    const day = s.startedAt.slice(0, 10)
    byDay.set(day, (byDay.get(day) ?? 0) + s.durationMinutes)
  }
  const topCategories = [...byCategory.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name, minutes]) => ({ name, minutes }))
  const bestEntry = [...byDay.entries()].sort((a, b) => b[1] - a[1])[0]
  const bestDay = bestEntry?.[0] ?? null
  const bestDayValue = bestEntry?.[1] ?? 0

  const focusDays = new Set(
    guitarSessions
      .filter((s) => s.type === 'focus' && s.completed)
      .map((s) => s.startedAt.slice(0, 10))
  )
  let currentStreak = 0
  const cursor = new Date(`${today}T00:00:00`)
  if (!focusDays.has(today)) cursor.setDate(cursor.getDate() - 1)
  while (focusDays.has(cursor.toISOString().slice(0, 10))) {
    currentStreak++
    cursor.setDate(cursor.getDate() - 1)
  }
  const guitarMinutesThisWeek =
    guitarSessions
      .filter(
        (s) =>
          s.type === 'focus' &&
          s.completed &&
          s.category.toLowerCase() === 'guitar' &&
          s.startedAt.slice(0, 10) >= weekStart &&
          s.startedAt.slice(0, 10) <= weekEnd
      )
      .reduce((sum, s) => sum + s.durationMinutes, 0) +
    guitarLogs
      .filter((l) => l.date >= weekStart && l.date <= weekEnd)
      .reduce((sum, l) => sum + l.minutes, 0)
  const tasksDone = weekItems.filter((i) => i.done).length
  const namazLogs = useLiveQuery(() => db.namazLogs.toArray(), []) ?? []
  const namazInWeek = namazLogs.filter((l) => l.date >= weekStart && l.date <= weekEnd).length
  const namazElapsedDays =
    Math.max(
      1,
      Math.round(
        (new Date(`${today}T00:00:00`).getTime() - new Date(`${weekStart}T00:00:00`).getTime()) / 86_400_000
      ) + 1
    )
  const namazPerDay = ((): number => {
    try {
      return computeDayPrayers(today, settings.namaz).slots.length || 5
    } catch {
      return 5
    }
  })()

  const shareOptions = {
    weekStart,
    weekEnd,
    totalFocusMinutes,
    focusChangePercent,
    bestDay,
    bestDayValue,
    topCategories,
    tasksDone,
    currentStreak,
    showNamaz: isModuleOn(settings.modules, 'namaz') && settings.shareCard.showNamaz,
    namazMarked: namazInWeek,
    namazTotal: namazElapsedDays * namazPerDay,
    showTaskTitles: settings.shareCard.showTaskTitles,
    taskTitles: settings.shareCard.showTaskTitles
      ? weekItems
          .filter((i) => i.done)
          .slice(0, 3)
          .map((i) => i.title)
      : [],
    cardTheme: 'light' as const,
    language: 'en' as const,
    showRamadan: ramadanActive && showRamadan,
    ramadanFasts: ramadanDays.filter((day) => day.date >= weekStart && day.date <= weekEnd && day.fast === 'fasting').length,
    ramadanPages: ramadanDays.filter((day) => day.date >= weekStart && day.date <= weekEnd).reduce((sum, day) => sum + day.quranPages, 0),
    showGuitar: isModuleOn(settings.modules, 'guitar') && showGuitar && guitarMinutesThisWeek > 0,
    guitarMinutesValue: guitarMinutesThisWeek
  }

  return (
    <>
      <Card className="rounded-xs border border-accent/35 bg-accent/[0.06] px-3.5 py-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-ink">{t('week.shareCard')}</p>
            <p className="mt-0.5 label-text text-muted">{t('week.shareCardHint')}</p>
          </div>
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            aria-label={t('week.shareCard')}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-accent bg-accent text-on-accent transition-colors hover:bg-accent-hover active:bg-accent-pressed focus-ring"
          >
            <Share size={16} weight="bold" />
          </button>
        </div>
      </Card>

      <Modal open={shareOpen} onClose={() => setShareOpen(false)} title={t('week.shareCard')}>
        <ShareCardCanvas options={shareOptions} onClose={() => setShareOpen(false)} />
      </Modal>

      <Modal open={optionsOpen} onClose={() => setOptionsOpen(false)} title={t('week.shareOptions')}>
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <span className="label-text text-ink">{t('week.shareNamaz')}</span>
            <button
              type="button"
              role="switch"
              aria-checked={shareOptions.showNamaz}
              aria-label={t('week.shareNamaz')}
              onClick={() =>
                void updateSettings({
                  shareCard: { ...settings.shareCard, showNamaz: !settings.shareCard.showNamaz }
                })
              }
              className={cn(
                'relative inline-flex shrink-0 h-6 w-11 rounded-full cursor-pointer transition-colors focus-ring',
                shareOptions.showNamaz ? 'bg-accent' : 'bg-line'
              )}
            >
              <span className="sr-only">{shareOptions.showNamaz ? t('common.on') : t('common.off')}</span>
            </button>
          </div>
          <p className="label-text leading-relaxed text-muted">
            {t('week.shareNamazHint')}
          </p>

          <div className="flex items-center justify-between">
            <span className="label-text text-ink">{t('week.shareTaskTitles')}</span>
            <button
              type="button"
              role="switch"
              aria-checked={shareOptions.showTaskTitles}
              aria-label={t('week.shareTaskTitles')}
              onClick={() =>
                void updateSettings({
                  shareCard: {
                    ...settings.shareCard,
                    showTaskTitles: !settings.shareCard.showTaskTitles
                  }
                })
              }
              className={cn(
                'relative inline-flex shrink-0 h-6 w-11 rounded-full cursor-pointer transition-colors focus-ring',
                shareOptions.showTaskTitles ? 'bg-accent' : 'bg-line'
              )}
            >
              <span className="sr-only">{shareOptions.showTaskTitles ? t('common.on') : t('common.off')}</span>
            </button>
          </div>
          <p className="label-text leading-relaxed text-muted">
            {t('week.shareTaskTitlesHint')}
          </p>

          <div className="flex items-center justify-between">
            <span className="label-text text-ink">{t('week.shareRamadan')}</span>
            <button
              type="button"
              role="switch"
              aria-checked={showRamadan}
              aria-label={t('week.shareRamadan')}
              onClick={() => setShowRamadan((value) => !value)}
              className={cn(
                'relative inline-flex shrink-0 h-6 w-11 rounded-full cursor-pointer transition-colors focus-ring',
                showRamadan ? 'bg-accent' : 'bg-line'
              )}
            >
              <span className="sr-only">{showRamadan ? t('common.on') : t('common.off')}</span>
            </button>
          </div>
          <p className="label-text leading-relaxed text-muted">
            {t('week.shareRamadanHint')}
          </p>

          <div className="flex items-center justify-between">
            <span className="label-text text-ink">{t('settings.shareCard.guitarMinutes')}</span>
            <button
              type="button"
              role="switch"
              aria-checked={showGuitar}
              aria-label={t('settings.shareCard.guitarMinutes')}
              onClick={() => {
                const next = !showGuitar
                setShowGuitar(next)
                void updateSettings({ shareCard: { ...settings.shareCard, guitarMinutes: next } })
              }}
              className={cn(
                'relative inline-flex shrink-0 h-6 w-11 rounded-full cursor-pointer transition-colors focus-ring',
                showGuitar ? 'bg-accent' : 'bg-line'
              )}
            >
              <span className="sr-only">{showGuitar ? t('common.on') : t('common.off')}</span>
            </button>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setOptionsOpen(false)}>
              {t('common.close')}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
