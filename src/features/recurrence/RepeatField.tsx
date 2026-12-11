import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Repeat } from '@phosphor-icons/react'
import type { Recurrence } from '../../types'
import { Input } from '../../components/ui/Input'
import { cn } from '../../lib/cn'

type RepeatType = Recurrence['type']

export interface RepeatConfig {
  type: RepeatType | 'none'
  interval: number
  weekdays: number[]
  monthDay: number | null
  endDate: string | null
}

interface RepeatFieldProps {
  value: RepeatConfig | null
  onChange: (value: RepeatConfig | null) => void
  disabled?: boolean
}

const TYPE_KEYS: Array<{ type: RepeatConfig['type']; labelKey: string }> = [
  { type: 'none', labelKey: 'recurrence.none' },
  { type: 'daily', labelKey: 'recurrence.daily' },
  { type: 'weekly', labelKey: 'recurrence.weekly' },
  { type: 'monthly', labelKey: 'recurrence.monthly' },
  { type: 'every_n_days', labelKey: 'recurrence.everyNDays' },
  { type: 'every_n_weeks', labelKey: 'recurrence.everyNWeeks' }
]

export function RepeatField({ value, onChange, disabled = false }: RepeatFieldProps) {
  const { t } = useTranslation()
  const [type, setType] = useState<RepeatConfig['type']>(value?.type ?? 'none')
  const [interval, setInterval] = useState(value?.interval ?? 1)
  const [weekdays, setWeekdays] = useState<number[]>(value?.weekdays ?? [])
  const [monthDay, setMonthDay] = useState<string>(value?.monthDay?.toString() ?? '')
  const [endDate, setEndDate] = useState(value?.endDate ?? '')

  // Initialize from value
  useEffect(() => {
    if (value) {
      setType(value.type)
      setInterval(value.interval)
      setWeekdays(value.weekdays)
      setMonthDay(value.monthDay?.toString() ?? '')
      setEndDate(value.endDate ?? '')
    }
  }, [value])

  function build(): RepeatConfig | null {
    if (type === 'none') return null
    return configFor(type)
  }

  /** Build a config for a type using the currently edited fields. */
  function configFor(next: RepeatConfig['type']): RepeatConfig {
    return {
      type: next,
      interval: Math.max(1, interval),
      weekdays: next === 'weekly' ? weekdays : [],
      monthDay: next === 'monthly' ? (monthDay ? Number(monthDay) : null) : null,
      endDate: endDate || null
    }
  }

  /** Selecting a type applies it immediately so one tap is enough. */
  function selectType(next: RepeatConfig['type']) {
    setType(next)
    if (next === 'none') {
      onChange(null)
      return
    }
    onChange(configFor(next))
  }

  function toggleWeekday(day: number) {
    setWeekdays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]))
  }

  const isNType = type === 'every_n_days' || type === 'every_n_weeks'

  return (
    <div className="space-y-3">
      <div>
        <label className="mb-2 block text-[11px] uppercase tracking-[0.16em] text-muted">
          {t('recurrence.repeat')}
        </label>
        <div className="flex flex-wrap gap-2">
          {TYPE_KEYS.map((opt) => (
            <button
              key={opt.type}
              type="button"
              disabled={disabled}
              onClick={() => selectType(opt.type)}
              className={cn(
                'flex items-center gap-2 rounded-[2px] border px-3 py-2 text-[12px] transition-colors disabled:opacity-50',
                type === opt.type
                  ? 'border-accent bg-accent-soft text-accent-text'
                  : 'border-line text-ink/90 hover:border-accent/40 hover:bg-surface-2'
              )}
            >
              <Repeat size={14} className={type === opt.type ? 'text-accent-text' : 'text-muted'} />
              {t(opt.labelKey)}
            </button>
          ))}
        </div>
      </div>

      {type !== 'none' && (
        <div className="space-y-3 border border-line p-3 rounded-[2px] bg-surface-2">
          {type === 'weekly' && (
            <>
              <p className="text-[11px] uppercase tracking-[0.2em] text-muted mb-2">
                {t('recurrence.weekdays')}
              </p>
              <div className="grid grid-cols-7 gap-1">
                {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((label, i) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleWeekday(i)}
                    className={cn(
                      'h-8 w-8 rounded-full text-[11px] transition-colors focus-ring',
                      weekdays.includes(i)
                        ? 'bg-accent text-on-accent'
                        : 'bg-transparent text-muted hover:bg-surface-2'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {weekdays.length === 0 && <p className="text-[11px] text-muted">{t('recurrence.weekdaysEmpty')}</p>}
            </>
          )}
          {type === 'monthly' && (
            <div className="space-y-2">
              <label className="block">
                <span className="mb-1 block text-[11px] uppercase tracking-[0.16em] text-muted">
                  {t('recurrence.monthDay')}
                </span>
                <Input
                  type="number"
                  min={1}
                  max={31}
                  value={monthDay}
                  onChange={(event: React.ChangeEvent<HTMLInputElement>) => setMonthDay(event.target.value)}
                  className="w-20"
                  disabled={disabled}
                />
              </label>
              <p className="text-[11px] text-muted">
                {t('recurrence.monthDayHint')}
              </p>
            </div>
          )}
          {isNType && (
            <div className="space-y-2">
              <label className="block">
                <span className="mb-1 block text-[11px] uppercase tracking-[0.16em] text-muted">
                  {t('recurrence.everyN', { unit: type === 'every_n_days' ? t('recurrence.days') : t('recurrence.weeks') })}
                </span>
                <Input
                  type="number"
                  min={1}
                  value={interval.toString()}
                  onChange={(event: React.ChangeEvent<HTMLInputElement>) => setInterval(Math.max(1, Number(event.target.value) || 1))}
                  className="w-20"
                  disabled={disabled}
                />
              </label>
            </div>
          )}
          <div className="space-y-2">
            <label className="block">
              <span className="mb-1 block text-[11px] uppercase tracking-[0.16em] text-muted">
                {t('recurrence.endDate')}
              </span>
              <Input type="date" value={endDate} onChange={(event: React.ChangeEvent<HTMLInputElement>) => setEndDate(event.target.value)} disabled={disabled} />
            </label>
            <p className="text-[11px] text-muted">{t('recurrence.endHint')}</p>
          </div>
        </div>
      )}

      <button
        type="button"
        disabled={disabled || type === 'none'}
        onClick={() => {
          onChange(type === 'none' ? null : build())
        }}
        className="w-full text-[12px] text-muted underline decoration-line underline-offset-4 hover:text-accent-text focus-ring disabled:opacity-40"
      >
        {type === 'none' ? t('recurrence.none') : t('recurrence.setRepeat')}
      </button>
    </div>
  )
}
