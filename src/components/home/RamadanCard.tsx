import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { ArrowRight, MoonStars } from '@phosphor-icons/react'
import { getDaysForSeason } from '../../db/ramadanActions'
import { useSettings } from '../../hooks/useSettings'
import { useRamadan } from '../../features/ramadan/useRamadan'
import { countdownLabel } from '../../features/namaz/prayer'
import { seasonDay } from '../../lib/ramadanDates'
import { nextRamadanMoment, ramadanTimesForDay } from '../../lib/ramadanTimes'
import type { Page } from '../../types'

export function RamadanCard({ onNavigate }: { onNavigate: (page: Page, options?: { category?: string; edit?: number }) => void }) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const ram = settings.ramadan
  const { season, today, active, nearPrompt } = useRamadan()
  const [now, setNow] = useState(() => new Date())
  const days = useLiveQuery(async () => (season ? getDaysForSeason(season.id) : []), [season?.id]) ?? []

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  if (!season) return null
  const dayNumber = seasonDay(today, season)
  if (!active && !nearPrompt) return null

  let nextLine = ''
  try {
    const times = ramadanTimesForDay(today, settings.namaz, ram)
    const next = nextRamadanMoment(times, now)
    if (next.kind === 'sehri') nextLine = t('ramadan.homeNextSehri', { time: countdownLabel(next.inMs) })
    else if (next.kind === 'iftar') nextLine = t('ramadan.homeNextIftar', { time: countdownLabel(next.inMs) })
  } catch {
    nextLine = ''
  }
  const todayRow = days.find((day) => day.date === today)
  const fastLine = todayRow?.fast === 'fasting' ? t('ramadan.homeFasting') : todayRow?.fast === 'not' ? t('ramadan.homeNotFasting') : ''

  return (
    <button
      type="button"
      onClick={() => onNavigate('ramadan')}
      className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xs border border-accent/35 bg-accent/[0.06] px-3.5 py-3 text-left focus-ring"
    >
      <MoonStars size={18} className="shrink-0 text-accent-text" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block label-text font-medium text-ink">
          {t('ramadan.homeTitle')}
          {dayNumber != null ? ` · ${t('ramadan.day', { day: dayNumber })}` : ''}
        </span>
        <span className="mt-0.5 block label-text leading-relaxed text-muted">
          {[nextLine, todayRow ? t('ramadan.homePages', { count: todayRow.quranPages }) : '', fastLine].filter(Boolean).join(' · ')}
        </span>
      </span>
      <ArrowRight size={16} className="shrink-0 text-muted" aria-hidden="true" />
    </button>
  )
}
