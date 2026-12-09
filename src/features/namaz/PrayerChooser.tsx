import { CheckCircle, ClockCounterClockwise, UsersThree, X } from '@phosphor-icons/react'
import type { NamazStatus } from '../../types'
import { Modal } from '../../components/ui/Modal'
import { cn } from '../../lib/cn'

const OPTIONS: Array<{ status: NamazStatus; label: string; hint: string; Icon: typeof CheckCircle }> = [
  { status: 'ontime', label: 'On time', hint: 'Waqt par padhi', Icon: CheckCircle },
  { status: 'jamaat', label: 'Jamaat', hint: 'Jamaat ke saath', Icon: UsersThree },
  { status: 'qaza', label: 'Qaza', hint: 'Baad me padhi', Icon: ClockCounterClockwise }
]

interface PrayerChooserProps {
  open: boolean
  label: string
  dateLabel: string
  current: NamazStatus | null
  onClose: () => void
  onPick: (status: NamazStatus | null) => void
}

export function PrayerChooser({ open, label, dateLabel, current, onClose, onPick }: PrayerChooserProps) {
  return (
    <Modal open={open} onClose={onClose} title={label} subtitle={dateLabel}>
      <ul className="divide-y divide-line border border-line">
        {OPTIONS.map(({ status, label: optionLabel, hint, Icon }) => (
          <li key={status}>
            <button
              type="button"
              onClick={() => onPick(status)}
              className={cn(
                'flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2 focus-ring',
                current === status && 'bg-accent-soft/70'
              )}
            >
              <Icon size={17} className={current === status ? 'text-accent' : 'text-muted'} />
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] text-ink">{optionLabel}</span>
                <span className="mt-0.5 block text-[11px] text-muted">{hint}</span>
              </span>
              {current === status && (
                <span className="text-[10px] uppercase tracking-[0.12em] text-accent">abhi</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {current != null && (
        <button
          type="button"
          onClick={() => onPick(null)}
          className="mt-3 inline-flex items-center gap-1.5 text-[12px] text-muted transition-colors hover:text-danger focus-ring"
        >
          <X size={13} /> Mark hatao
        </button>
      )}
    </Modal>
  )
}
