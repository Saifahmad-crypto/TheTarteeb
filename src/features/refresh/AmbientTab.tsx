import { useTranslation } from 'react-i18next'
import { CloudRain, Fan, Pause, Play, Waves, Wind } from '@phosphor-icons/react'
import type { AmbientId } from '../../types'
import { useSettings } from '../../hooks/useSettings'
import { useAmbientPlayer } from './useAmbientPlayer'
import { cn } from '../../lib/cn'
import { Card, SectionLabel } from '../../components/ui/Card'

const SOUNDS: Array<{ id: AmbientId; labelKey: string; Icon: typeof Wind }> = [
  { id: 'rain', labelKey: 'refresh.sounds.rain', Icon: CloudRain },
  { id: 'brown', labelKey: 'refresh.sounds.brown', Icon: Waves },
  { id: 'white', labelKey: 'refresh.sounds.white', Icon: Waves },
  { id: 'pink', labelKey: 'refresh.sounds.pink', Icon: Waves },
  { id: 'fan', labelKey: 'refresh.sounds.fan', Icon: Fan },
  { id: 'wind', labelKey: 'refresh.sounds.wind', Icon: Wind }
]

const SLEEP_OPTIONS: Array<0 | 15 | 30 | 60> = [0, 15, 30, 60]

function VolumeSlider({
  value,
  onChange,
  label
}: {
  value: number
  onChange: (value: number) => void
  label: string
}) {
  return (
    <input
      type="range"
      min={0}
      max={100}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      aria-label={label}
      className="min-h-[44px] w-full accent-accent"
    />
  )
}

export function AmbientTab() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const ambient = settings.refresh.ambient
  const { supported, active, remaining, soundError, toggle, stopAll, changeVolume, changeMaster } =
    useAmbientPlayer()

  const patchAmbient = (next: Partial<typeof ambient>) =>
    void updateSettings({ refresh: { ...settings.refresh, ambient: { ...ambient, ...next } } })

  return (
    <div className="space-y-3">
      {!supported && (
        <p className="rounded-[2px] border border-line bg-field/60 px-3 py-2 label-text text-muted">
          {t('refresh.audioUnsupported')}
        </p>
      )}

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('refresh.master')}</SectionLabel>
        </div>
        <div className="px-4 py-3">
          <VolumeSlider value={ambient.master} onChange={changeMaster} label={t('refresh.master')} />
        </div>
        <div className="border-t border-line px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="label-text uppercase tracking-label text-label">{t('refresh.sleep')}</span>
            {active.length > 0 && (
              <button
                type="button"
                onClick={stopAll}
                className="min-h-[44px] rounded-full border border-line px-3 label-text text-muted hover:text-danger focus-ring"
              >
                {t('refresh.stopAll')}
              </button>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {SLEEP_OPTIONS.map((minutes) => (
              <button
                key={minutes}
                type="button"
                onClick={() => patchAmbient({ sleepMinutes: minutes })}
                aria-pressed={ambient.sleepMinutes === minutes}
                className={cn(
                  'min-h-[44px] rounded-full border px-3 label-text font-medium transition-colors focus-ring',
                  ambient.sleepMinutes === minutes
                    ? 'border-accent bg-accent-soft text-accent-text'
                    : 'border-line text-muted hover:border-accent/50 hover:text-accent-text'
                )}
              >
                {minutes === 0 ? t('refresh.off') : t('refresh.minutes', { count: minutes })}
              </button>
            ))}
          </div>
          {remaining != null && (
            <p className="mt-1.5 label-text tabular-nums text-muted">
              {t('refresh.sleepRemaining', { time: `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}` })}
            </p>
          )}
        </div>
      </Card>

      {soundError && (
        <p className="label-text leading-relaxed text-danger" role="alert">
          {t('refresh.soundFailed')}
        </p>
      )}
      <div className="space-y-2">
        {SOUNDS.map(({ id, labelKey, Icon }) => {
          const on = active.includes(id)
          const full = !on && active.length >= 3
          return (
            <div key={id} className={cn('rounded-[2px] border px-3 py-2.5', on ? 'border-accent/50 bg-accent-soft/40' : 'border-line')}>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void toggle(id)}
                  disabled={full || !supported}
                  aria-pressed={on}
                  aria-label={on ? t('refresh.pause') : t('refresh.play')}
                  className={cn(
                    'grid h-11 w-11 shrink-0 place-items-center rounded-full border transition-colors focus-ring disabled:opacity-40',
                    on
                      ? 'border-accent bg-accent text-on-accent'
                      : 'border-line text-muted hover:border-accent/40 hover:text-accent-text'
                  )}
                >
                  {on ? <Pause size={16} weight="fill" /> : <Play size={16} weight="fill" />}
                </button>
                <button
                  type="button"
                  onClick={() => void toggle(id)}
                  disabled={full || !supported}
                  aria-pressed={on}
                  className={cn(
                    'inline-flex min-h-[44px] flex-1 items-center gap-2 rounded-xs px-1 text-left label-text font-medium transition-colors focus-ring disabled:opacity-40',
                    on ? 'text-accent-text' : 'text-ink'
                  )}
                >
                  <Icon size={16} /> {t(labelKey)}
                </button>
                <span className="label-text tabular-nums text-muted">{ambient.mix[id]}</span>
              </div>
              <VolumeSlider
                value={ambient.mix[id]}
                onChange={(value) => changeVolume(id, value)}
                label={t(labelKey)}
              />
            </div>
          )
        })}
      </div>

      <Card>
        <div className="space-y-1 px-4 py-3">
          <Toggle
            label={t('refresh.autoplayOnFocus')}
            checked={ambient.autoplayOnFocus}
            onChange={(value) => patchAmbient({ autoplayOnFocus: value })}
          />
          <Toggle
            label={t('refresh.stopAtBreak')}
            checked={ambient.stopAtBreak}
            onChange={(value) => patchAmbient({ stopAtBreak: value })}
          />
          <p className="label-text leading-relaxed text-muted">{t('refresh.prayerPauseHint')}</p>
          <p className="label-text leading-relaxed text-muted">{t('refresh.backgroundNote')}</p>
        </div>
      </Card>
    </div>
  )
}

export function Toggle({
  label,
  checked,
  onChange
}: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <div className="flex min-h-[44px] items-center justify-between gap-3">
      <span className="label-text text-ink">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-ring',
          checked ? 'bg-accent' : 'bg-line'
        )}
      >
        <span
          className={cn(
            'block h-4 w-4 rounded-full bg-on-accent shadow-sm transition-transform',
            checked ? 'translate-x-[24px]' : 'translate-x-0.5'
          )}
        />
      </button>
    </div>
  )
}
