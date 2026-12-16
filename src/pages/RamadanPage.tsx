import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { BookOpen, CalendarBlank, Check, DownloadSimple, Heart, Minus, MoonStars, Plus, Star } from '@phosphor-icons/react'
import { emptyDay, emptyNight, finishSeason, getDaysForSeason, getNightsForSeason, markEid, putDayWithUndo, putNightWithUndo, putSeasonWithUndo } from '../db/ramadanActions'
import { useSettings } from '../hooks/useSettings'
import { useRamadan } from '../features/ramadan/useRamadan'
import { computeDayPrayers, countdownLabel, formatGregorianDate, formatHijriDate, formatPrayerTime } from '../features/namaz/prayer'
import { downloadRamadanIcs } from '../lib/ramadanIcs'
import { buildQuranPlan } from '../lib/ramadanPlan'
import { applyShift, dayDiffKey, eidKey, isOddNight, LAST_TEN_NIGHTS, nightForMoment, nightStartKey, seasonDay } from '../lib/ramadanDates'
import { nextRamadanMoment, ramadanTimesForDay } from '../lib/ramadanTimes'
import { cn } from '../lib/cn'
import type { Page, RamadanDay, RamadanNight, RamadanSeason, RamadanSettings, RamadanTaraweeh } from '../types'
import { Card, SectionLabel } from '../components/ui/Card'
import { Button } from '../components/ui/Button'

const EMPTY_DAYS: RamadanDay[] = []
const EMPTY_NIGHTS: RamadanNight[] = []

function ToggleButton({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'flex min-h-[44px] items-center gap-2 rounded-full border px-3 py-2 label-text focus-ring',
        pressed ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-ink hover:border-accent/40'
      )}
    >
      {pressed && <Check size={15} aria-hidden="true" />}
      <span>{children}</span>
    </button>
  )
}

function NumberField({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (next: number) => void }) {
  const [draft, setDraft] = useState(String(value))
  useEffect(() => setDraft(String(value)), [value])
  return (
    <label className="block">
      <span className="mb-1.5 block label-text uppercase tracking-label text-label">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          const parsed = Math.max(min, Math.min(max, Math.floor(Number(draft) || min)))
          setDraft(String(parsed))
          onChange(parsed)
        }}
        className="min-h-[44px] w-full rounded-xs border border-line bg-field px-3 text-sm text-ink focus-ring"
      />
    </label>
  )
}

export function RamadanPage({ onNavigate }: { onNavigate: (page: Page, options?: { category?: string; edit?: number }) => void }) {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const ram = settings.ramadan
  const { season, today, window: windowKind, nearPrompt } = useRamadan()
  const [now, setNow] = useState(() => new Date())
  const [shiftDraft, setShiftDraft] = useState(0)
  const [manualDraft, setManualDraft] = useState('')
  const [qazaDraft, setQazaDraft] = useState(String(ram.qazaCount))
  const [noteDraft, setNoteDraft] = useState('')
  const finishedRef = useRef<string | null>(null)

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => setQazaDraft(String(ram.qazaCount)), [ram.qazaCount])
  const seasonId = season?.id
  useEffect(() => {
    if (season) {
      setShiftDraft(season.shift)
      setManualDraft(season.manualStart ?? '')
    }
    // Reset drafts only when the season changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seasonId])

  const days = useLiveQuery(async () => (season ? getDaysForSeason(season.id) : EMPTY_DAYS), [seasonId]) ?? EMPTY_DAYS
  const nights = useLiveQuery(async () => (season ? getNightsForSeason(season.id) : EMPTY_NIGHTS), [seasonId]) ?? EMPTY_NIGHTS
  const todayRow = days.find((day) => day.date === today) ?? null
  const dayNumber = season ? seasonDay(today, season) : null
  const isEid = season != null && eidKey(season) === today
  const prayerDay = useMemo(() => {
    try {
      return computeDayPrayers(today, settings.namaz)
    } catch {
      return null
    }
  }, [today, settings.namaz])
  const times = useMemo(() => {
    try {
      return ramadanTimesForDay(today, settings.namaz, ram)
    } catch {
      return null
    }
  }, [today, settings.namaz, ram])

  useEffect(() => {
    const row = days.find((day) => day.date === today)
    if (row) setNoteDraft(row.sadaqahNote)
  }, [today, days])

  // Close the month on Eid day with a neutral summary (once per season).
  useEffect(() => {
    if (!season || !isEid || season.summary || finishedRef.current === season.id) return
    finishedRef.current = season.id
    void finishSeason(season, ram.qazaCount)
  }, [season, isEid, ram.qazaCount])

  if (!season) {
    return (
      <div className="space-y-5">
        <SectionLabel>{t('ramadan.section')}</SectionLabel>
        <Card className="px-4 py-4">
          <h1 className="font-display text-xl leading-tight text-ink">{t('ramadan.notActiveTitle')}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">{t('ramadan.notActiveBody')}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              onClick={() =>
                void updateSettings({
                  ramadan: {
                    ...ram,
                    mode: 'on',
                    manualStart: ram.manualStart ?? today,
                    autoPromptDismissedFor: null
                  }
                })
              }
            >
              <MoonStars size={16} /> {t('ramadan.setupButton')}
            </Button>
            <Button variant="ghost" onClick={() => onNavigate('ramadanHistory')}>
              {t('ramadan.history')}
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  const pagesRead = days.reduce((sum, day) => sum + Math.max(0, day.quranPages), 0)
  const monthDays = season.monthLength ?? 30
  const quran = buildQuranPlan({
    totalPages: ram.quranTotalPages,
    monthDays,
    targetMode: ram.quranTargetMode,
    targetDays: ram.quranTargetDays,
    pagesPerDay: ram.quranPagesPerDay,
    pagesRead,
    daysElapsed: dayNumber ?? 0
  })
  const hijri = formatHijriDate(today)
  const gregorian = formatGregorianDate(today, settings.namaz.timezone)
  const tonight = times && dayNumber != null ? nightForMoment(now, times.maghrib, dayNumber) : null
  const showLastTen = tonight != null && tonight >= 21
  const next = times ? nextRamadanMoment(times, now) : null

  async function persistDay(patch: Partial<RamadanDay>, label: string) {
    if (!season || dayNumber == null) return
    const base = todayRow ?? emptyDay(today, season.id, dayNumber)
    await putDayWithUndo({ ...base, ...patch }, label)
  }

  async function persistNight(night: number, patch: Partial<RamadanNight>) {
    if (!season) return
    const base = nights.find((entry) => entry.night === night) ?? emptyNight(season.id, night)
    await putNightWithUndo({ ...base, ...patch }, t('ramadan.nightLabel', { night }))
  }

  async function saveSetup(next: RamadanSeason) {
    await putSeasonWithUndo({ ...next, setupDone: true }, t('ramadan.setupTitle'))
    if (next.manualStart) {
      await updateSettings({ ramadan: { ...ram, manualStart: next.manualStart, mode: 'on' } })
    } else if (ram.mode === 'auto') {
      await updateSettings({ ramadan: { ...ram, mode: 'on', autoPromptDismissedFor: null } })
    }
  }

  async function setFast(status: 'fasting' | 'not') {
    const wasNot = todayRow?.fast === 'not'
    await persistDay({ fast: status }, t('ramadan.fast'))
    if (status === 'not' && !wasNot) {
      await updateSettings({ ramadan: { ...ram, qazaCount: ram.qazaCount + 1 } })
    }
    if (status === 'fasting' && wasNot) {
      await updateSettings({ ramadan: { ...ram, qazaCount: Math.max(0, ram.qazaCount - 1) } })
    }
  }

  function patchRamadan(patch: Partial<RamadanSettings>) {
    void updateSettings({ ramadan: { ...ram, ...patch } })
  }

  const taraweehOptions: Array<{ value: RamadanTaraweeh; labelKey: string }> = [
    { value: 'none', labelKey: 'ramadan.taraweehNone' },
    { value: 'some', labelKey: 'ramadan.taraweehSome' },
    { value: '8', labelKey: 'ramadan.taraweeh8' },
    { value: '20', labelKey: 'ramadan.taraweeh20' },
    { value: 'masjid', labelKey: 'ramadan.taraweehMasjid' }
  ]

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <SectionLabel>{t('ramadan.section')}</SectionLabel>
          <h1 className="mt-2 font-display text-[1.625rem] leading-tight text-ink">
            {isEid ? t('ramadan.eidDay') : dayNumber != null ? t('ramadan.day', { day: dayNumber }) : t('ramadan.title')}
          </h1>
          <p className="mt-1 label-text text-muted">{hijri ? t('ramadan.hijriLine', { gregorian, hijri }) : gregorian}</p>
        </div>
        <Button variant="ghost" className="min-h-[44px] shrink-0" onClick={() => onNavigate('ramadanHistory')}>
          {t('ramadan.history')}
        </Button>
      </div>

      {nearPrompt && windowKind === 'before' && (
        <Card className="border-accent/35 px-4 py-3">
          <p className="text-sm text-ink">{t('ramadan.nearTitle')}</p>
          <p className="mt-1 label-text leading-relaxed text-muted">{t('ramadan.nearBody', { date: season.start })}</p>
          <div className="mt-2 flex gap-2">
            <Button className="min-h-[44px]" onClick={() => patchRamadan({ autoPromptDismissedFor: season.id })}>
              {t('ramadan.setup')}
            </Button>
            <Button variant="ghost" className="min-h-[44px]" onClick={() => patchRamadan({ autoPromptDismissedFor: season.id })}>
              {t('ramadan.dismiss')}
            </Button>
          </div>
        </Card>
      )}

      {!season.setupDone && (
        <Card className="px-4 py-4">
          <h2 className="font-display text-lg leading-tight text-ink">{t('ramadan.setupTitle')}</h2>
          <p className="mt-1.5 label-text leading-relaxed text-muted">{t('ramadan.setupInfo')}</p>
          <p className="mt-2 label-text text-muted">
            {t('ramadan.estimatedStart')}: {season.estimatedStart}
          </p>
          <label className="mt-3 block">
            <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('ramadan.shiftLabel')}</span>
            <span className="label-text text-muted">{t('ramadan.shiftHint')} ({shiftDraft > 0 ? `+${shiftDraft}` : shiftDraft})</span>
            <span className="mt-2 flex gap-2">
              {[-2, -1, 0, 1, 2].map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={shiftDraft === value}
                  onClick={() => setShiftDraft(value)}
                  className={cn('min-h-[44px] min-w-[44px] rounded-full border px-3 label-text focus-ring', shiftDraft === value ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-ink')}
                >
                  {value > 0 ? `+${value}` : value}
                </button>
              ))}
            </span>
          </label>
          <label className="mt-3 block">
            <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('ramadan.manualLabel')}</span>
            <input
              type="date"
              value={manualDraft}
              onChange={(event) => setManualDraft(event.target.value)}
              className="min-h-[44px] w-full rounded-xs border border-line bg-field px-3 text-sm text-ink focus-ring"
            />
            <span className="mt-1 block label-text text-muted">{t('ramadan.manualHint')}</span>
          </label>
          <Button
            className="mt-3 min-h-[44px]"
            onClick={() =>
              void saveSetup({
                ...season,
                manualStart: manualDraft || null,
                shift: manualDraft ? dayDiffKey(season.estimatedStart, manualDraft) : shiftDraft,
                start: manualDraft || applyShift(season.estimatedStart, shiftDraft)
              })
            }
          >
            {t('ramadan.useRamadan')}
          </Button>
        </Card>
      )}

      {isEid ? (
        <Card className="border-accent/35 px-4 py-4">
          <h2 className="font-display text-xl leading-tight text-ink">{t('ramadan.eidTitle')}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">{t('ramadan.eidBody')}</p>
          <div className="mt-3">
            <ToggleButton pressed={todayRow?.eidFitrSadaqah ?? false} onClick={() => void persistDay({ eidFitrSadaqah: !(todayRow?.eidFitrSadaqah ?? false) }, t('ramadan.eidFitr'))}>
              <Heart size={15} aria-hidden="true" /> {t('ramadan.eidFitr')}
            </ToggleButton>
          </div>
          {season.summary && (
            <div className="mt-4 border-t border-line pt-3">
              <p className="label-text uppercase tracking-label text-label">{t('ramadan.monthSummary')}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink">
                {t('ramadan.fasts')}: {season.summary.fasts} · {t('ramadan.qaza')}: {season.summary.qazaAtEnd} · {t('ramadan.pagesReadTotal')}:{' '}
                {season.summary.pagesRead} · {t('ramadan.juzGrid')}: {season.summary.juzTicked} · {t('ramadan.nightsMarked')}: {season.summary.nightsMarked}
              </p>
            </div>
          )}
        </Card>
      ) : null}

      {dayNumber != null && !isEid && times && prayerDay && (
        <>
          <Card className="px-4 py-4">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="label-text uppercase tracking-label text-label">{t('ramadan.sehriEnds')}</p>
                <p className="mt-1 text-sm font-medium tabular-nums text-ink">{formatPrayerTime(times.sehriEnd, settings.namaz)}</p>
              </div>
              <div>
                <p className="label-text uppercase tracking-label text-label">{t('ramadan.iftar')}</p>
                <p className="mt-1 text-sm font-medium tabular-nums text-ink">{formatPrayerTime(times.iftar, settings.namaz)}</p>
              </div>
              <div>
                <p className="label-text uppercase tracking-label text-label">{t('ramadan.taraweeh')}</p>
                <p className="mt-1 text-sm font-medium tabular-nums text-ink">{formatPrayerTime(times.taraweeh, settings.namaz)}</p>
              </div>
            </div>
            {next && next.kind !== 'done' && next.at && (
              <p className="mt-3 text-center label-text text-accent-text">
                {next.kind === 'sehri'
                  ? t('ramadan.nextSehri', { time: countdownLabel(next.inMs) })
                  : next.kind === 'iftar'
                    ? t('ramadan.nextIftar', { time: countdownLabel(next.inMs) })
                    : t('ramadan.nextTaraweeh', { time: countdownLabel(next.inMs) })}
              </p>
            )}
            <p className="mt-2 text-center label-text leading-relaxed text-muted">
              {t('ramadan.taraweehInfo')} · {t('ramadan.confirmMasjid')}
            </p>
            <button type="button" onClick={() => onNavigate('namaz')} className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-1.5 label-text font-medium text-accent-text underline-offset-4 hover:underline focus-ring">
              <MoonStars size={14} aria-hidden="true" /> {t('ramadan.viewNamaz')}
            </button>
          </Card>

          <Card className="px-4 py-4">
            <h2 className="font-display text-lg leading-tight text-ink">{t('ramadan.fast')}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <ToggleButton pressed={todayRow?.fast === 'fasting'} onClick={() => void setFast('fasting')}>
                {t('ramadan.fasting')}
              </ToggleButton>
              <ToggleButton pressed={todayRow?.fast === 'not'} onClick={() => void setFast('not')}>
                {t('ramadan.notFasting')}
              </ToggleButton>
              <ToggleButton pressed={todayRow?.sehriDone ?? false} onClick={() => void persistDay({ sehriDone: !(todayRow?.sehriDone ?? false) }, t('ramadan.sehriDone'))}>
                {t('ramadan.sehriDone')}
              </ToggleButton>
              <ToggleButton pressed={todayRow?.iftarDone ?? false} onClick={() => void persistDay({ iftarDone: !(todayRow?.iftarDone ?? false) }, t('ramadan.iftarDone'))}>
                {t('ramadan.iftarDone')}
              </ToggleButton>
            </div>
            <h3 className="mt-4 label-text uppercase tracking-label text-label">{t('ramadan.taraweehLabel')}</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {taraweehOptions.map((option) => (
                <ToggleButton key={option.value} pressed={todayRow?.taraweeh === option.value} onClick={() => void persistDay({ taraweeh: option.value }, t('ramadan.taraweehLabel'))}>
                  {t(option.labelKey)}
                </ToggleButton>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <ToggleButton pressed={todayRow?.sadaqah ?? false} onClick={() => void persistDay({ sadaqah: !(todayRow?.sadaqah ?? false) }, t('ramadan.sadaqah'))}>
                <Heart size={15} aria-hidden="true" /> {t('ramadan.sadaqah')}
              </ToggleButton>
              <input
                aria-label={t('ramadan.sadaqahNote')}
                placeholder={t('ramadan.notePlaceholder')}
                value={noteDraft}
                onChange={(event) => setNoteDraft(event.target.value)}
                onBlur={() => {
                  if ((todayRow?.sadaqahNote ?? '') !== noteDraft) void persistDay({ sadaqahNote: noteDraft }, t('ramadan.sadaqah'))
                }}
                className="min-h-[44px] min-w-[180px] flex-1 rounded-xs border border-line bg-field px-3 text-sm text-ink focus-ring"
              />
            </div>
            <div className="mt-4 border-t border-line pt-3">
              <p className="label-text text-muted">
                {t('ramadan.qazaTitle')}: {t('ramadan.qazaBody', { count: ram.qazaCount })}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <input
                  aria-label={t('ramadan.qazaTitle')}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={qazaDraft}
                  onChange={(event) => setQazaDraft(event.target.value)}
                  className="min-h-[44px] w-24 rounded-xs border border-line bg-field px-3 text-sm text-ink focus-ring"
                />
                <Button variant="ghost" className="min-h-[44px]" onClick={() => patchRamadan({ qazaCount: Math.max(0, Math.floor(Number(qazaDraft) || 0)) })}>
                  {t('ramadan.qazaSave')}
                </Button>
              </div>
            </div>
          </Card>

          <Card className="px-4 py-4">
            <h2 className="flex items-center gap-2 font-display text-lg leading-tight text-ink">
              <BookOpen size={18} aria-hidden="true" /> {t('ramadan.quranTitle')}
            </h2>
            <div className="mt-3 flex items-center gap-2">
              <span className="label-text text-muted">{t('ramadan.pagesToday')}</span>
              <button type="button" aria-label={t('ramadan.pagesRead')} onClick={() => void persistDay({ quranPages: Math.max(0, (todayRow?.quranPages ?? 0) - 1) }, t('ramadan.quranTitle'))} className="grid h-11 w-11 place-items-center rounded-full border border-line text-ink focus-ring">
                <Minus size={16} />
              </button>
              <span className="min-w-[3rem] text-center text-base font-medium tabular-nums text-ink">{todayRow?.quranPages ?? 0}</span>
              <button type="button" aria-label={t('ramadan.pagesRead')} onClick={() => void persistDay({ quranPages: (todayRow?.quranPages ?? 0) + 1 }, t('ramadan.quranTitle'))} className="grid h-11 w-11 place-items-center rounded-full border border-line text-ink focus-ring">
                <Plus size={16} />
              </button>
              <span className="label-text text-muted">{todayRow?.juz != null ? t('ramadan.currentJuz', { juz: todayRow.juz }) : ''}</span>
            </div>
            <p className="mt-3 text-sm text-ink">{t('ramadan.dailyTarget', { count: quran.remainingDailyTarget })}</p>
            <p className="mt-1 label-text leading-relaxed text-muted">
              {t('ramadan.remaining', { count: quran.remainingPages })} · {t('ramadan.daysLeft', { count: quran.daysLeft })}
              {quran.status === 'complete'
                ? ` · ${t('ramadan.finished')}`
                : quran.status === 'behind'
                  ? ` · ${t('ramadan.behind', { count: quran.behindPages })}`
                  : ` · ${t('ramadan.onTrack')}`}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <NumberField label={t('ramadan.totalPages')} value={ram.quranTotalPages} min={1} max={1000} onChange={(value) => patchRamadan({ quranTotalPages: value })} />
              {ram.quranTargetMode === 'days' ? (
                <NumberField label={t('ramadan.targetDays')} value={ram.quranTargetDays} min={1} max={60} onChange={(value) => patchRamadan({ quranTargetDays: value })} />
              ) : (
                <NumberField label={t('ramadan.perDay')} value={ram.quranPagesPerDay} min={1} max={100} onChange={(value) => patchRamadan({ quranPagesPerDay: value })} />
              )}
            </div>
            <label className="mt-3 block">
              <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('ramadan.targetLabel')}</span>
              <select
                value={ram.quranTargetMode}
                onChange={(event) => patchRamadan({ quranTargetMode: event.target.value === 'pages' ? 'pages' : 'days' })}
                className="min-h-[44px] w-full rounded-xs border border-line bg-field px-3 text-sm text-ink focus-ring"
              >
                <option value="days">{t('ramadan.targetDays')}</option>
                <option value="pages">{t('ramadan.targetPagesMode')}</option>
              </select>
            </label>
            <h3 className="mt-4 label-text uppercase tracking-label text-label">
              {t('ramadan.juzGrid')} · {t('ramadan.juzDone', { count: todayRow?.juz ?? 0 })}
            </h3>
            <div className="mt-2 grid grid-cols-6 gap-1.5">
              {Array.from({ length: 30 }, (_, index) => index + 1).map((juz) => {
                const ticked = (todayRow?.juz ?? 0) >= juz
                return (
                  <button
                    key={juz}
                    type="button"
                    aria-pressed={ticked}
                    aria-label={`${t('ramadan.juz')} ${juz}`}
                    onClick={() => void persistDay({ juz: ticked && (todayRow?.juz ?? 0) === juz ? juz - 1 || null : juz }, t('ramadan.juzGrid'))}
                    className={cn('min-h-[44px] rounded-xs border label-text tabular-nums focus-ring', ticked ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-ink')}
                  >
                    {juz}
                  </button>
                )
              })}
            </div>
          </Card>

          {showLastTen && (
            <Card className="px-4 py-4">
              <h2 className="font-display text-lg leading-tight text-ink">{t('ramadan.lastTen')}</h2>
              <p className="mt-1.5 label-text leading-relaxed text-muted">{t('ramadan.nightHelp')}</p>
              <p className="label-text leading-relaxed text-muted">{t('ramadan.lastTenHelp')}</p>
              <div className="mt-3 space-y-3">
                {LAST_TEN_NIGHTS.filter((night) => night <= monthDays + 1).map((night) => {
                  const row = nights.find((entry) => entry.night === night) ?? emptyNight(season.id, night)
                  const current = tonight === night
                  return (
                    <div key={night} className={cn('rounded-xs border px-3 py-2', current ? 'border-accent/50 bg-accent-soft/40' : 'border-line')}>
                      <p className="flex items-center gap-1.5 label-text font-medium text-ink">
                        {t('ramadan.nightLabel', { night })}
                        {isOddNight(night) && (
                          <span className="inline-flex items-center gap-1 text-accent-text">
                            <Star size={12} aria-hidden="true" weight="fill" /> {t('ramadan.oddNight')}
                          </span>
                        )}
                        <span className="text-muted">· {nightStartKey(season.start, night)}</span>
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <ToggleButton pressed={row.qiyam} onClick={() => void persistNight(night, { qiyam: !row.qiyam })}>{t('ramadan.qiyam')}</ToggleButton>
                        <ToggleButton pressed={row.quran} onClick={() => void persistNight(night, { quran: !row.quran })}>{t('ramadan.quranNight')}</ToggleButton>
                        <ToggleButton pressed={row.dua} onClick={() => void persistNight(night, { dua: !row.dua })}>{t('ramadan.dua')}</ToggleButton>
                        <ToggleButton pressed={row.dhikr} onClick={() => void persistNight(night, { dhikr: !row.dhikr })}>{t('ramadan.dhikr')}</ToggleButton>
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>
          )}

          {dayNumber >= 28 && (
            <Card className="px-4 py-3">
              <div className="flex flex-wrap gap-2">
                <Button variant="ghost" className="min-h-[44px]" onClick={() => void markEid(season, 'tomorrow', today).then((next) => putSeasonWithUndo(next, t('ramadan.markEid')))}>
                  <CalendarBlank size={15} /> {t('ramadan.eidTomorrow')}
                </Button>
                <Button variant="ghost" className="min-h-[44px]" onClick={() => void markEid(season, 'today', today).then((next) => putSeasonWithUndo(next, t('ramadan.markEid')))}>
                  <CalendarBlank size={15} /> {t('ramadan.eidToday')}
                </Button>
              </div>
            </Card>
          )}
        </>
      )}

      <Card className="px-4 py-4">
        <h2 className="label-text uppercase tracking-label text-label">{t('ramadan.section')}</h2>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <NumberField label={t('ramadan.sehriMargin')} value={ram.sehriMarginMin} min={0} max={60} onChange={(value) => patchRamadan({ sehriMarginMin: value })} />
          <NumberField label={t('ramadan.iftarAdjust')} value={ram.iftarAdjustMin} min={-30} max={30} onChange={(value) => patchRamadan({ iftarAdjustMin: value })} />
          <NumberField label={t('ramadan.icsSehriAlarm')} value={ram.icsSehriAlarmMin} min={0} max={120} onChange={(value) => patchRamadan({ icsSehriAlarmMin: value })} />
          <NumberField label={t('ramadan.icsIftarAlarm')} value={ram.icsIftarAlarmMin} min={0} max={120} onChange={(value) => patchRamadan({ icsIftarAlarmMin: value })} />
        </div>
        <p className="mt-1.5 label-text text-muted">{t('ramadan.marginNote')}</p>
        <div className="mt-3 space-y-2">
          <ToggleButton pressed={ram.taraweehInIcs} onClick={() => patchRamadan({ taraweehInIcs: !ram.taraweehInIcs })}>{t('ramadan.includeTaraweehIcs')}</ToggleButton>
          <ToggleButton pressed={ram.pauseAtSehriIftar} onClick={() => patchRamadan({ pauseAtSehriIftar: !ram.pauseAtSehriIftar })}>{t('ramadan.pauseAtSehri')}</ToggleButton>
          <ToggleButton pressed={ram.weeklyIncludeRamadan} onClick={() => patchRamadan({ weeklyIncludeRamadan: !ram.weeklyIncludeRamadan })}>{t('ramadan.weeklyInclude')}</ToggleButton>
          <ToggleButton pressed={ram.shareIncludeRamadan} onClick={() => patchRamadan({ shareIncludeRamadan: !ram.shareIncludeRamadan })}>{t('ramadan.shareInclude')}</ToggleButton>
        </div>
        <label className="mt-3 block">
          <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('ramadan.modeLabel')}</span>
          <select
            value={ram.mode}
            onChange={(event) => patchRamadan({ mode: event.target.value === 'on' || event.target.value === 'off' ? event.target.value : 'auto' })}
            className="min-h-[44px] w-full rounded-xs border border-line bg-field px-3 text-sm text-ink focus-ring"
          >
            <option value="auto">{t('ramadan.modeAuto')}</option>
            <option value="on">{t('ramadan.modeOn')}</option>
            <option value="off">{t('ramadan.modeOff')}</option>
          </select>
        </label>
        <Button
          className="mt-3 min-h-[44px]"
          onClick={() =>
            downloadRamadanIcs(season as RamadanSeason, settings.namaz, ram, {
              sehriEnd: t('ramadan.sehriEnds'),
              iftar: t('ramadan.iftar'),
              taraweeh: t('ramadan.taraweeh'),
              note: t('ramadan.icsNote'),
              location: settings.namaz.locationLabel
            })
          }
        >
          <DownloadSimple size={16} /> {t('ramadan.downloadIcs')}
        </Button>
        <p className="mt-1.5 label-text leading-relaxed text-muted">{t('ramadan.icsNote')}</p>
      </Card>

      <button type="button" onClick={() => onNavigate('ramadanHistory')} className="flex min-h-[44px] w-full items-center justify-center label-text font-medium text-accent-text underline-offset-4 hover:underline focus-ring">
        {t('ramadan.history')}
      </button>
    </div>
  )
}
