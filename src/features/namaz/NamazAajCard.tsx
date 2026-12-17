import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRight, MapPin, MoonStars } from '@phosphor-icons/react'
import { useSettings } from '../../hooks/useSettings'
import type { Page } from '../../types'
import { Card, SectionLabel } from '../../components/ui/Card'
import { useNamazAllLogs } from '../../features/namaz/useNamazLogs'
import { useNamazDay } from '../../features/namaz/useNamazDay'
import { countdownLabel, formatPrayerTime } from '../../features/namaz/prayer'
import { markedPrayersForDay } from '../../features/namaz/stats'
import { prayerStatusClass } from '../../features/namaz/PrayerRow'

export function NamazAajCard({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const day = useNamazDay()
  const logs = useNamazAllLogs()
  const marks = useMemo(() => markedPrayersForDay(logs ?? [], day.dayKey), [logs, day.dayKey])
  const marked = day.today.slots.filter((slot) => marks.has(slot.key)).length

  return (
    <Card className="rounded-[6px]">
      <button
        type="button"
        onClick={() => onNavigate('namaz')}
        className="flex w-full items-center gap-3 px-4 py-3 text-left focus-ring"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-accent-text">
          <MoonStars size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <SectionLabel>{t('home.namazAaj.section')}</SectionLabel>
          {day.next ? (
            <>
              <p className="mt-1 font-display text-[1.0625rem] leading-tight text-ink">
                {day.next.slot.label}{' '}
                <span className="text-muted">{formatPrayerTime(day.next.at, settings.namaz)}</span>
              </p>
              <p className="mt-0.5 label-text text-accent-text">
                {t('home.namazAaj.in', { time: countdownLabel(day.next.inMs) })}
              </p>
            </>
          ) : (
            <p className="mt-1 label-text text-muted">{t('home.namazAaj.fallback')}</p>
          )}
          <div className="mt-2 flex items-center gap-1.5">
            {day.today.slots.map((slot) => (
              <span
                key={slot.key}
                title={`${slot.label}: ${marks.has(slot.key) ? t('home.namazAaj.marked') : t('home.namazAaj.pending')}`}
                className={`h-[7px] w-[7px] rounded-[1px] ${prayerStatusClass(marks.get(slot.key)?.status ?? null)}`}
              />
            ))}
            <span className="ml-1 label-text tabular-nums text-muted">{marked}/5</span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="hidden label-text uppercase tracking-label text-label sm:inline">
            {settings.namaz.locationLabel.split(',')[0]}
          </span>
          <ArrowRight size={13} className="text-muted" />
        </div>
      </button>
      <div className="flex items-center gap-1.5 border-t border-line px-4 py-2 label-text text-muted">
        <MapPin size={10} /> {settings.namaz.locationLabel}
        {!day.next && <span className="ml-auto">{t('home.namazAaj.check')}</span>}
      </div>
    </Card>
  )
}
