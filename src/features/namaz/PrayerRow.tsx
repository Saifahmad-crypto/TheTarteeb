import { useTranslation } from 'react-i18next'
import { CaretRight } from '@phosphor-icons/react'
import type { NamazStatus } from '../../types'
import { cn } from '../../lib/cn'

export const STATUS_KEY: Record<NamazStatus, string> = {
  ontime: 'ontime',
  jamaat: 'jamaat',
  qaza: 'qaza',
  done: 'done'
}

export function prayerStatusClass(status: NamazStatus | null): string {
  if (status === 'ontime' || status === 'done') return 'bg-success'
  if (status === 'jamaat') return 'bg-accent'
  if (status === 'qaza') return 'bg-muted/50'
  return 'bg-line'
}

export function statusChipClass(status: NamazStatus | null): string {
  if (status === 'ontime') return 'border-success/35 bg-success/[0.06] text-success'
  if (status === 'jamaat') return 'border-accent/40 bg-accent-soft text-accent-text'
  if (status === 'qaza') return 'border-line bg-surface-2 text-muted'
  if (status === 'done') return 'border-success/35 bg-success/[0.06] text-success'
  return 'border-line text-muted'
}

interface PrayerRowProps {
  label: string
  time: string
  status: NamazStatus | null
  current?: boolean
  onOpen: () => void
}

export function PrayerRow({ label, time, status, current = false, onOpen }: PrayerRowProps) {
  const { t } = useTranslation()
  const statusLabel = status ? t(`namaz.status.${STATUS_KEY[status]}`) : t('namaz.status.notMarked')
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`${label} ${time} — ${statusLabel}`}
        aria-current={current ? 'time' : undefined}
        className={cn(
          'flex w-full items-center gap-3 border-l-2 px-4 py-3 text-left transition-colors hover:bg-surface-2 focus-ring',
          current ? 'border-l-accent bg-accent/[0.035]' : 'border-l-transparent'
        )}
      >
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[14px] leading-snug text-ink">
            {label}
            {current && <span className="h-1.5 w-1.5 bg-accent" aria-hidden="true" />}
          </p>
          <p className="mt-0.5 text-[12px] tabular-nums text-muted">{time}</p>
        </div>
        <span
          className={cn(
            'shrink-0 rounded-[2px] border px-2 py-1 text-[10px] uppercase tracking-[0.1em]',
            statusChipClass(status)
          )}
        >
          {statusLabel}
        </span>
        <CaretRight size={13} className="shrink-0 text-line" />
      </button>
    </li>
  )
}
