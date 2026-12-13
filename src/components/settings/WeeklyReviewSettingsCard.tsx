import { useTranslation } from 'react-i18next'
import { CalendarCheck, DownloadSimple } from '@phosphor-icons/react'
import { useSettings } from '../../hooks/useSettings'
import { buildIcs, downloadIcs, type CalendarEvent } from '../../features/reminders/ics'
import { Card, SectionLabel } from '../ui/Card'
import { Button } from '../ui/Button'

const DAY_OPTIONS: Array<{ day: number; labelKey: string; rruleDay: string }> = [
  { day: 1, labelKey: 'academics.weekdaysShort.mo', rruleDay: 'MO' },
  { day: 2, labelKey: 'academics.weekdaysShort.tu', rruleDay: 'TU' },
  { day: 3, labelKey: 'academics.weekdaysShort.we', rruleDay: 'WE' },
  { day: 4, labelKey: 'academics.weekdaysShort.th', rruleDay: 'TH' },
  { day: 5, labelKey: 'academics.weekdaysShort.fr', rruleDay: 'FR' },
  { day: 6, labelKey: 'academics.weekdaysShort.sa', rruleDay: 'SA' },
  { day: 0, labelKey: 'academics.weekdaysShort.su', rruleDay: 'SU' }
]

/** Weekly review schedule: day, time, on/off, optional prayer line, .ics download. */
export function WeeklyReviewSettingsCard() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const cfg = settings.weeklyReview

  function patch(partial: Partial<typeof cfg>) {
    void updateSettings({ weeklyReview: { ...cfg, ...partial } })
  }

  function downloadWeeklyIcs() {
    const [hh, mm] = cfg.time.split(':').map(Number)
    const start = new Date()
    start.setHours(hh ?? 18, mm ?? 0, 0, 0)
    while (start.getDay() !== cfg.day) start.setDate(start.getDate() + 1)
    const rruleDay = DAY_OPTIONS.find((o) => o.day === cfg.day)?.rruleDay ?? 'SU'
    const event: CalendarEvent = {
      uid: 'tarteeb-weekly-review',
      start,
      summary: t('weeklyReview.settingsTitle'),
      rrule: `FREQ=WEEKLY;BYDAY=${rruleDay}`,
      floating: true,
      sequence: 1
    }
    downloadIcs('tarteeb-weekly-review.ics', buildIcs([event], t('weeklyReview.settingsTitle')))
  }

  return (
    <Card>
      <div className="px-4 pt-4">
        <SectionLabel>{t('weeklyReview.settingsTitle')}</SectionLabel>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">{t('weeklyReview.settingsDesc')}</p>
      </div>
      <div className="space-y-4 px-4 py-4">
        <div className="flex min-h-[44px] items-center justify-between gap-3">
          <span className="label-text text-ink">{t('weeklyReview.settingsEnabled')}</span>
          <button
            type="button"
            role="switch"
            aria-checked={cfg.enabled}
            aria-label={t('weeklyReview.settingsEnabled')}
            onClick={() => patch({ enabled: !cfg.enabled })}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-ring ${
              cfg.enabled ? 'bg-accent' : 'bg-line'
            }`}
          >
            <span
              className={`block h-4 w-4 rounded-full bg-on-accent shadow-sm transition-transform ${
                cfg.enabled ? 'translate-x-[24px]' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="label-text text-ink" htmlFor="weekly-review-day">
            {t('weeklyReview.settingsDay')}
          </label>
          <select
            id="weekly-review-day"
            value={cfg.day}
            onChange={(event) => patch({ day: Number(event.target.value) })}
            className="min-h-[44px] rounded-[2px] border border-field-line bg-field px-2 text-sm text-ink focus-ring"
          >
            {DAY_OPTIONS.map((option) => (
              <option key={option.day} value={option.day}>
                {t(option.labelKey)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="label-text text-ink" htmlFor="weekly-review-time">
            {t('weeklyReview.settingsTime')}
          </label>
          <input
            id="weekly-review-time"
            type="time"
            value={cfg.time}
            onChange={(event) => patch({ time: event.target.value })}
            className="min-h-[44px] rounded-[2px] border border-field-line bg-field px-2 text-sm text-ink focus-ring"
          />
        </div>

        <div className="flex min-h-[44px] items-center justify-between gap-3">
          <span className="label-text text-ink">{t('weeklyReview.settingsIncludePrayer')}</span>
          <button
            type="button"
            role="switch"
            aria-checked={cfg.includePrayer}
            aria-label={t('weeklyReview.settingsIncludePrayer')}
            onClick={() => patch({ includePrayer: !cfg.includePrayer })}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-ring ${
              cfg.includePrayer ? 'bg-accent' : 'bg-line'
            }`}
          >
            <span
              className={`block h-4 w-4 rounded-full bg-on-accent shadow-sm transition-transform ${
                cfg.includePrayer ? 'translate-x-[24px]' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        <div>
          <Button variant="ghost" size="sm" onClick={downloadWeeklyIcs}>
            <DownloadSimple size={14} /> {t('weeklyReview.settingsIcs')}
          </Button>
          <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed text-muted">
            <CalendarCheck size={13} className="mt-0.5 shrink-0" /> {t('weeklyReview.settingsIcsNote')}
          </p>
        </div>
      </div>
    </Card>
  )
}
