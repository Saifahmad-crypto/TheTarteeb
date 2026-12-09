import { useMemo, useState } from 'react'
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
import { PrayerRow, STATUS_LABEL, statusChipClass } from './PrayerRow'
import { PrayerChooser } from './PrayerChooser'

const EXTRA_LABELS: Array<{ key: NamazKey; label: string; hint: string }> = [
  { key: 'tahajjud', label: 'Tahajjud', hint: 'Raat ka nafl' },
  { key: 'duha', label: 'Duha', hint: 'Chasht' },
  { key: 'witr', label: 'Witr', hint: 'Isha ke baad' },
  { key: 'quran', label: 'Quran padha', hint: 'Aaj tilawat' }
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

export function NamazPage({ onNavigate }: { onNavigate: (page: Page) => void }) {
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
    <div className="space-y-4">
      <Card className="rounded-[6px]">
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div className="min-w-0">
            <SectionLabel>Namaz</SectionLabel>
            <h2 className="mt-2 font-display text-[22px] leading-tight">Aaj ka waqt</h2>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-muted">
              <MapPin size={12} className="shrink-0" />
              <span className="truncate">{namaz.locationLabel}</span>
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="text-accent transition-colors hover:text-accent-hover focus-ring"
              >
                badlo
              </button>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label="Namaz settings kholo"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-[2px] border border-line text-muted transition-colors hover:border-accent/40 hover:text-accent focus-ring"
          >
            <ArrowSquareOut size={15} />
          </button>
        </div>

        <div className="mt-3 border-t border-line px-4 py-3">
          <p className="text-[12px] text-ink">{formatGregorianDate(day.dayKey, namaz.timezone)}</p>
          <p className="mt-0.5 text-[11px] text-muted">
            {hijri ?? 'Hijri tareekh is browser me available nahi.'}
          </p>
        </div>

        <div className="border-t border-line bg-accent/[0.035] px-4 py-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">Next</p>
          {day.next ? (
            <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-display text-[24px] leading-tight">
                {day.next.slot.label}{' '}
                <span className="text-[15px] font-normal text-muted">
                  {formatPrayerTime(day.next.at, namaz)}
                </span>
              </p>
              <p className="text-[15px] tabular-nums text-accent">
                {day.next.inMs <= 0 ? 'abhi' : `in ${countdownLabel(day.next.inMs)}`}
              </p>
            </div>
          ) : (
            <p className="mt-1 text-sm text-muted">Agle waqt ka hisaab nahi ban paya.</p>
          )}
          <p className="mt-1 text-[11px] text-muted">
            {day.beforeFajr
              ? 'Fajr se pehle — kal ki Isha abhi mark ho sakti hai.'
              : `${todayMarked} / 5 aaj mark ho gayi.`}
          </p>
        </div>
      </Card>

      {day.beforeFajr && yesterdayIsha == null && (
        <Card className="border-line">
          <div className="flex items-center gap-3 px-4 py-3">
            <MoonStars size={18} className="shrink-0 text-muted" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] text-ink">Kal ki Isha abhi baaki hai</p>
              <p className="mt-0.5 text-[11px] text-muted">Fajr se pehle mark kar sakte ho.</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => openChooser(day.yesterdayKey, 'isha', 'Isha · kal')}
            >
              Mark
            </Button>
          </div>
        </Card>
      )}

      <Card>
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <div>
            <SectionLabel>Aaj ki namaz</SectionLabel>
            <h2 className="mt-2 font-display text-[19px] leading-tight">Ek tap me mark</h2>
          </div>
          <span className="font-display text-[22px] tabular-nums text-accent">{todayMarked}/5</span>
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
            <p className="text-[11px] text-muted">
              Shuruq (sunrise) {formatPrayerTime(day.today.sunrise, namaz)} · Fajr ka waqt sunrise par khatam.
            </p>
          </li>
        </ul>

        {namaz.showExtras && (
          <div className="border-t border-line">
            <p className="px-4 pt-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
              Sunnah / Nafl
            </p>
            <ul className="mt-1 divide-y divide-line">
              {EXTRA_LABELS.map((extra) => {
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
                        <span className="block text-[13px] text-ink">{extra.label}</span>
                        <span className="block text-[10px] text-muted">{extra.hint}</span>
                      </span>
                      <span className="text-[10px] uppercase tracking-[0.12em] text-muted">
                        {done ? 'Done' : 'Tick'}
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
            <SectionLabel>Qaza</SectionLabel>
            <h2 className="mt-2 font-display text-[19px] leading-tight">Sirf hisaab</h2>
          </div>
          <span className="font-display text-[26px] tabular-nums text-muted">{qazaTotal}</span>
        </div>
        <p className="px-4 py-3 text-[11px] leading-relaxed text-muted">
          Qaza marks ka total. Koi jaldi nahi — aaj se aage badho. Ye counter sirf record ke liye hai.
        </p>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>Is hafta</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">Namaz ka hisaab</h2>
        </div>
        {!week ? (
          <p className="px-4 py-8 text-center text-sm text-muted">Hisaab lag raha hai…</p>
        ) : (
          <>
            <div className="mt-4 px-4">
              <div className="flex items-end justify-between gap-3">
                <p className="font-display text-[30px] leading-none">
                  {week.marked} <span className="text-[16px] font-normal text-muted">/ {week.total}</span>
                </p>
                <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                  <Flame size={12} weight={week.streak > 0 ? 'fill' : 'regular'} className={week.streak > 0 ? 'text-accent' : ''} />
                  {week.streak} din streak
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
                  <span className="w-20 shrink-0 text-[12px] text-ink">{stat.label}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-[1px] bg-surface-2">
                    <div
                      className="h-full bg-accent"
                      style={{ width: `${stat.total > 0 ? Math.round((stat.marked / stat.total) * 100) : 0}%` }}
                    />
                  </div>
                  <span className="w-10 shrink-0 text-right text-[11px] tabular-nums text-muted">
                    {stat.marked}/{stat.total}
                  </span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-line px-4 py-3 text-[11px] text-muted">
              <span>On time <span className="text-ink">{week.ontime}</span></span>
              <span>Jamaat <span className="text-ink">{week.jamaat}</span></span>
              <span>Qaza <span className="text-ink">{week.qaza}</span></span>
              {week.mostMissed && (
                <span>
                  Sabse zyada chhoota: <span className="text-ink">{PRAYER_LABELS[week.mostMissed]}</span>
                </span>
              )}
            </div>
          </>
        )}
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>30 din</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">Purani namaz edit karo</h2>
          <p className="mt-1 text-[11px] text-muted">Tap karke On time / Jamaat / Qaza mark karo.</p>
        </div>
        <ul className="mt-3 divide-y divide-line border-t border-line">
          {weekHistory.map((date) => {
            const marks = markedPrayersForDay(logs ?? [], date)
            return (
              <li key={date} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] text-ink">{dayHeading(date, day.dayKey)}</p>
                  <p className="text-[10px] text-muted">{formatShort(date)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {day.today.slots.map((slot) => {
                    const status = marks.get(slot.key)?.status ?? null
                    return (
                      <button
                        key={slot.key}
                        type="button"
                        onClick={() => openChooser(date, slot.key, `${slot.label} · ${formatShort(date)}`)}
                        aria-label={`${slot.label} ${formatShort(date)} — ${status ? STATUS_LABEL[status] : 'mark nahi'}`}
                        title={`${slot.label}: ${status ? STATUS_LABEL[status] : 'mark nahi'}`}
                        className={cn(
                          'grid h-7 w-7 place-items-center rounded-[2px] border text-[10px] font-semibold transition-colors focus-ring',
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
          <SectionLabel>Calendar</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">Namaz ke alarm</h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
            App band ho to notification nahi aayega. Phone ke alarm/calendar ke liye .ics download karo — 30 din
            ke 5 waqt, {namaz.icsReminderMinutes} min pehle reminder ke saath.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => downloadPrayerIcs(namaz, day.dayKey, 30)}
            >
              <DownloadSimple size={14} /> Download (.ics)
            </Button>
            <Button variant="quiet" size="sm" onClick={() => onNavigate('week')}>
              <CalendarDots size={14} /> Hafta summary
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex items-center gap-3 px-4 py-3">
          <CalendarBlank size={16} className="shrink-0 text-muted" />
          <p className="text-[11px] leading-relaxed text-muted">
            Qibla, masjid timetable aur local ikhtilaf ke liye apni masjid se match kar lena.
          </p>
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




