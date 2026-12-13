import { useTranslation } from 'react-i18next'
import { Clock } from '@phosphor-icons/react'
import { useSettings } from '../../hooks/useSettings'
import { Card, SectionLabel } from '../ui/Card'
import { cn } from '../../lib/cn'

export function TimelineSettingsCard() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const timeline = settings.timeline

  const patch = (next: Partial<typeof timeline>) =>
    void updateSettings({ timeline: { ...timeline, ...next } })

  return (
    <Card>
      <div className="px-4 pt-4">
        <SectionLabel>{t('timeline.settingsSection')}</SectionLabel>
        <h2 className="mt-2 font-display text-[1.25rem] leading-tight">{t('timeline.section')}</h2>
      </div>
      <div className="space-y-3 px-4 py-3">
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('timeline.dayStart')}</span>
            <input
              type="time"
              value={timeline.dayStart}
              onChange={(event) => patch({ dayStart: event.target.value })}
              className="h-11 w-full rounded-xs border border-field-line bg-field px-3 text-ink focus-ring"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('timeline.dayEnd')}</span>
            <input
              type="time"
              value={timeline.dayEnd}
              onChange={(event) => patch({ dayEnd: event.target.value })}
              className="h-11 w-full rounded-xs border border-field-line bg-field px-3 text-ink focus-ring"
            />
          </label>
        </div>

        <label className="block">
          <span className="mb-1.5 block label-text uppercase tracking-label text-label">
            {t('timeline.defaultBlock')}: {timeline.defaultBlockMinutes}m
          </span>
          <input
            type="range"
            min={15}
            max={120}
            step={15}
            value={timeline.defaultBlockMinutes}
            onChange={(event) => patch({ defaultBlockMinutes: Number(event.target.value) })}
            className="min-h-[44px] w-full accent-accent"
          />
        </label>

        <div className="flex min-h-[44px] items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 label-text text-ink">
            <Clock size={14} /> {t('timeline.showHijri')}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={timeline.showHijri}
            aria-label={t('timeline.showHijri')}
            onClick={() => patch({ showHijri: !timeline.showHijri })}
            className={cn(
              'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-ring',
              timeline.showHijri ? 'bg-accent' : 'bg-line'
            )}
          >
            <span
              className={cn(
                'block h-4 w-4 rounded-full bg-on-accent shadow-sm transition-transform',
                timeline.showHijri ? 'translate-x-[24px]' : 'translate-x-0.5'
              )}
            />
          </button>
        </div>
      </div>
    </Card>
  )
}
