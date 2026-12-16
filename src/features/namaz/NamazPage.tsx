import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowSquareOut,
  CalendarBlank,
  CalendarDots,
  CheckCircle,
  DownloadSimple,
  Flame,
  Info,
  MapPin,
  MoonStars,
  Sparkle
} from '@phosphor-icons/react'
import type { NamazKey, NamazStatus, Page, PrayerKey } from '../../types'
import { useSettings } from '../../hooks/useSettings'
import { dayHeading, formatShort, lastNDays } from '../../lib/dates'
import { weekRangeFor } from '../../lib/stats'
import { cn } from '../../lib/cn'
import { Card, SectionLabel } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { LocalNote } from '../../pages/HomePage'
import { useNamazAllLogs, useNamazWeek } from './useNamazLogs'
import { useNamazDay } from './useNamazDay'
import { PRAYER_LABELS, countdownLabel, formatGregorianDate, formatHijriDate, formatPrayerTime } from './prayer'
import { countQaza, markedPrayersForDay } from './stats'
import { setNamazMark } from './db'
import { downloadPrayerIcs } from './prayerIcs'
import { PrayerRow, STATUS_KEY, statusChipClass } from './PrayerRow'
import { PrayerChooser } from './PrayerChooser'

const EXTRAS: Array<{ key: NamazKey; label?: string; labelKey?: string; hintKey: string }> = [
  { key: 'tahajjud', label: 'Tahajjud', hintKey: 'namaz.extrasHints.tahajjud' },
  { key: 'duha', label: 'Duha', hintKey: 'namaz.extrasHints.duha' },
  { key: 'witr', label: 'Witr', hintKey: 'namaz.extrasHints.witr' },
  { key: 'quran', labelKey: 'namaz.extrasQuran', hintKey: 'namaz.extrasHints.quran' }
]

const SHORT_LETTER: Record<PrayerKey, string> = {
  fajr: 'F',
  dhuhr: 'Z',
  asr: 'A',
  maghrib: 'M',
  isha: 'I'
}

interface ChooserState {
  date: string
  key: NamazKey
  label: string
}

export function NamazPage({ onNavigate }: { onNavigate: (page: Page, options?: { section?: string }) => void }) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const namaz = settings.namaz
  const day = useNamazDay()
  const logs = useNamazAllLogs()
  const [chooser, setChooser] = useState<ChooserState | null>(null)

  const weekDays = useMemo(
    () => weekRangeFor(day.dayKey, settings.weekStartsOn).days,
    [day.dayKey, settings.weekStartsOn]
  )
  const week = useNamazWeek(weekDays, day.dayKey)

  const statusByKey = useMemo(() => {
    const map = new Map<string, NamazStatus>()
    for (const log of logs ?? []) map.set(`${log.date}:${log.prayer}`, log.status)
    return map
  }, [logs])

  const todayMarks = useMemo(() => markedPrayersForDay(logs ?? [], day.dayKey), [logs, day.dayKey])
  const yesterdayIsha = statusByKey.get(`${day.yesterdayKey}:isha`) ?? null
  const qazaTotal = useMemo(() => countQaza(logs ?? []), [logs])

  const todayMarked = day.today.slots.filter((slot) => todayMarks.has(slot.key)).length
  const hijri = formatHijriDate(day.dayKey)
  const weekHistory = useMemo(() => lastNDays(30, day.dayKey).reverse(), [day.dayKey])

  function openChooser(date: string, key: NamazKey, label: string) {
    setChooser({ date, key, label })
  }

  async function pick(status: NamazStatus | null) {
    if (!chooser) return
    await setNamazMark(chooser.date, chooser.key, status)
    setChooser(null)
  }

  const currentKey = day.current?.key ?? null
  const chooserCurrent = chooser ? statusByKey.get(`${chooser.date}:${chooser.key}`) ?? null : null

  return (
    <div className="space-y-5">
      <Card className="rounded-[6px]">
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div className="min-w-0">
            <SectionLabel>{t('namaz.section')}</SectionLabel>
            <h2 className="mt-2 font-display text-[1.375rem] leading-tight">{t('namaz.heading')}</h2>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 label-text text-muted">
              <MapPin size={12} className="shrink-0" />
              <span className="truncate">{namaz.locationLabel}</span>
              <button
                type="button"
                onClick={() => onNavigate('settings', { section: 'prayer' })}
                className="text-accent-text transition-colors hover:text-accent-text-hover focus-ring"
              >
                {t('namaz.change')}
              </button>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('settings', { section: 'prayer' })}
            aria-label={t('namaz.settingsAria')}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-[2px] border border-line text-muted transition-colors hover:border-accent/40 hover:text-accent-text focus-ring"
          >
            <ArrowSquareOut size={15} />
          </button>
        </div>

        <div className="mt-3 border-t border-line px-4 py-3">
          <p className="text-xs text-ink">{formatGregorianDate(day.dayKey, namaz.timezone)}</p>
          <p className="mt-0.5 label-text text-muted">
            {hijri ?? t('namaz.beforeFajrShort')}
          </p>
        </div>

        <div className="border-t border-line bg-accent/[0.035] px-4 py-4">
          <p className="label-text font-semibold uppercase tracking-label text-muted">{t('namaz.next')}</p>
          {day.next ? (
            <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display text-[1.5rem] leading-tight">
                {day.next.slot.label}{' '}
                <span className="text-[0.9375rem] font-normal text-muted">
                  {formatPrayerTime(day.next.at, namaz)}
                </span>
              </p>
              <p className="text-[0.9375rem] tabular-nums text-accent-text">
                {day.next.inMs <= 0
                  ? t('namaz.now')
                  : t('namaz.in', { time: countdownLabel(day.next.inMs) })}
              </p>
            </div>
          ) : (
            <p className="mt-1 text-sm text-muted">{t('namaz.noNext')}</p>
          )}
          <p className="mt-1 label-text text-muted">
            {day.beforeFajr ? t('namaz.beforeFajr') : t('namaz.markedToday', { marked: todayMarked })}
          </p>
        </div>
      </Card>

      {day.beforeFajr && yesterdayIsha == null && (
        <Card className="border-line">
          <div className="flex items-center gap-3 px-4 py-3">
            <MoonStars size={18} className="shrink-0 text-muted" />
            <div className="min-w-0 flex-1">
              <p className="label-text text-ink">{t('namaz.yesterdayIsha')}</p>
              <p className="mt-0.5 label-text text-muted">{t('namaz.yesterdayIshaHint')}</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => openChooser(day.yesterdayKey, 'isha', t('namaz.ishaYesterday'))}
            >
              {t('namaz.mark')}
            </Button>
          </div>
        </Card>
      )}

      <Card>
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <div>
            <SectionLabel>{t('namaz.todaySection')}</SectionLabel>
            <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('namaz.oneTap')}</h2>
          </div>
          <span className="font-display text-[1.375rem] tabular-nums text-accent-text">{todayMarked}/5</span>
        </div>

        <ul className="mt-3 divide-y divide-line border-t border-line">
          {day.today.slots.map((slot) => (
            <PrayerRow
              key={slot.key}
              label={slot.label}
              time={formatPrayerTime(slot.time, namaz)}
              status={todayMarks.get(slot.key)?.status ?? null}
              current={currentKey === slot.key}
              onOpen={() => openChooser(day.dayKey, slot.key, slot.label)}
            />
          ))}
          <li className="flex items-center gap-3 bg-field/60 px-4 py-2.5">
            <Info size={13} className="shrink-0 text-muted" />
            <p className="label-text text-muted">
              {t('namaz.sunrise', { time: formatPrayerTime(day.today.sunrise, namaz) })}
            </p>
          </li>
        </ul>

        {namaz.showExtras && (
          <div className="border-t border-line">
            <p className="px-4 pt-3 label-text font-semibold uppercase tracking-label text-muted">
              {t('namaz.extras')}
            </p>
            <ul className="mt-1 divide-y divide-line">
              {EXTRAS.map((extra) => {
                const done = statusByKey.get(`${day.dayKey}:${extra.key}`) === 'done'
                return (
                  <li key={extra.key}>
                    <button
                      type="button"
                      onClick={() => void setNamazMark(day.dayKey, extra.key, done ? null : 'done')}
                      aria-pressed={done}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-surface-2 focus-ring"
                    >
                      <span
                        className={cn(
                          'grid h-6 w-6 shrink-0 place-items-center rounded-full border',
                          done ? 'border-success/40 bg-success/10 text-success' : 'border-line text-muted'
                        )}
                        aria-hidden="true"
                      >
                        {done ? <CheckCircle size={13} weight="fill" /> : <Sparkle size={12} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block label-text text-ink">
                          {extra.labelKey ? t(extra.labelKey) : extra.label}
                        </span>
                        <span className="block label-text text-muted">{t(extra.hintKey)}</span>
                      </span>
                      <span className="label-text uppercase tracking-label text-label">
                        {done ? t('namaz.extrasDone') : t('namaz.extrasTick')}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </Card>

      <Card>
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <div>
            <SectionLabel>{t('namaz.qazaSection')}</SectionLabel>
            <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('namaz.qazaHeading')}</h2>
          </div>
          <span className="font-display text-[1.625rem] tabular-nums text-muted">{qazaTotal}</span>
        </div>
        <p className="px-4 py-3 label-text leading-relaxed text-muted">{t('namaz.qazaBody')}</p>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('namaz.weekSection')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('namaz.weekHeading')}</h2>
        </div>
        {!week ? (
          <p className="px-4 py-8 text-center text-sm text-muted">{t('namaz.weekLoading')}</p>
        ) : (
          <>
            <div className="mt-4 px-4">
              <div className="flex items-end justify-between gap-3">
                <p className="font-display text-[1.875rem] leading-none">
                  {week.marked} <span className="text-base font-normal text-muted">/ {week.total}</span>
                </p>
                <span className="inline-flex items-center gap-1 label-text text-muted">
                  <Flame size={12} weight={week.streak > 0 ? 'fill' : 'regular'} className={week.streak > 0 ? 'text-accent-text' : ''} />
                  {t('namaz.streak', { count: week.streak })}
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-[1px] bg-surface-2">
                <div
                  className="h-full bg-accent"
                  style={{ width: `${week.total > 0 ? Math.round((week.marked / week.total) * 100) : 0}%` }}
                />
              </div>
            </div>

            <ul className="mt-4 divide-y divide-line border-t border-line">
              {week.perPrayer.map((stat) => (
                <li key={stat.key} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="w-20 shrink-0 text-xs text-ink">{stat.label}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-[1px] bg-surface-2">
                    <div
                      className="h-full bg-accent"
                      style={{ width: `${stat.total > 0 ? Math.round((stat.marked / stat.total) * 100) : 0}%` }}
                    />
                  </div>
                  <span className="w-10 shrink-0 text-right label-text tabular-nums text-muted">
                    {stat.marked}/{stat.total}
                  </span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line px-4 py-3 label-text text-muted">
              <span>{t('namaz.statOnTime')} <span className="text-ink">{week.ontime}</span></span>
              <span>{t('namaz.statJamaat')} <span className="text-ink">{week.jamaat}</span></span>
              <span>{t('namaz.statQaza')} <span className="text-ink">{week.qaza}</span></span>
              {week.mostMissed && (
                <span>
                  {t('namaz.mostMissed', { prayer: PRAYER_LABELS[week.mostMissed] })}
                </span>
              )}
            </div>
          </>
        )}
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('namaz.historySection')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('namaz.historyHeading')}</h2>
          <p className="mt-1 label-text text-muted">{t('namaz.historyHint')}</p>
        </div>
        <ul className="mt-3 divide-y divide-line border-t border-line">
          {weekHistory.map((date) => {
            const marks = markedPrayersForDay(logs ?? [], date)
            return (
              <li key={date} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-ink">{dayHeading(date, day.dayKey)}</p>
                  <p className="label-text text-muted">{formatShort(date)}</p>
                </div>
                <div className="flex max-w-full flex-wrap items-center gap-1">
                  {day.today.slots.map((slot) => {
                    const status = marks.get(slot.key)?.status ?? null
                    return (
                      <button
                        key={slot.key}
                        type="button"
                        onClick={() => openChooser(date, slot.key, `${slot.label} · ${formatShort(date)}`)}
                        aria-label={`${slot.label} ${formatShort(date)} — ${
                          status ? t(`namaz.status.${STATUS_KEY[status]}`) : t('namaz.status.notMarked')
                        }`}
                        title={`${slot.label}: ${
                          status ? t(`namaz.status.${STATUS_KEY[status]}`) : t('namaz.status.notMarked')
                        }`}
                        className={cn(
                          'grid h-7 w-7 place-items-center rounded-[2px] border label-text font-semibold transition-colors focus-ring',
                          statusChipClass(status)
                        )}
                      >
                        {SHORT_LETTER[slot.key]}
                      </button>
                    )
                  })}
                </div>
              </li>
            )
          })}
        </ul>
      </Card>

      <Card>
        <div className="px-4 py-4">
          <SectionLabel>{t('namaz.calendarSection')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('namaz.calendarHeading')}</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            {t('namaz.calendarBody', { minutes: namaz.icsReminderMinutes })}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => downloadPrayerIcs(namaz, day.dayKey, 30)}
            >
              <DownloadSimple size={14} /> {t('namaz.download')}
            </Button>
            <Button variant="quiet" size="sm" onClick={() => onNavigate('week')}>
              <CalendarDots size={14} /> {t('namaz.weekSummary')}
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex items-center gap-3 px-4 py-3">
          <CalendarBlank size={16} className="shrink-0 text-muted" />
          <p className="label-text leading-relaxed text-muted">{t('namaz.qibla')}</p>
        </div>
      </Card>

      <LocalNote />

      <PrayerChooser
        open={chooser != null}
        label={chooser?.label ?? ''}
        dateLabel={chooser ? formatGregorianDate(chooser.date, namaz.timezone) : ''}
        current={chooserCurrent}
        onClose={() => setChooser(null)}
        onPick={(status) => void pick(status)}
      />
    </div>
  )
}




