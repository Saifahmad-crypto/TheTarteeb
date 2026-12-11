import { useTranslation } from 'react-i18next'
import { CheckCircle, ClockCounterClockwise, UsersThree, X } from '@phosphor-icons/react'
import type { NamazStatus } from '../../types'
import { Modal } from '../../components/ui/Modal'
import { cn } from '../../lib/cn'

const OPTIONS: Array<{ status: NamazStatus; labelKey: string; hintKey: string; Icon: typeof CheckCircle }> = [
  { status: 'ontime', labelKey: 'namaz.status.ontime', hintKey: 'namaz.chooser.ontimeHint', Icon: CheckCircle },
  { status: 'jamaat', labelKey: 'namaz.status.jamaat', hintKey: 'namaz.chooser.jamaatHint', Icon: UsersThree },
  { status: 'qaza', labelKey: 'namaz.status.qaza', hintKey: 'namaz.chooser.qazaHint', Icon: ClockCounterClockwise }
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
  const { t } = useTranslation()
  return (
    <Modal open={open} onClose={onClose} title={label} subtitle={dateLabel}>
      <ul className="divide-y divide-line border border-line">
        {OPTIONS.map(({ status, labelKey, hintKey, Icon }) => (
          <li key={status}>
            <button
              type="button"
              onClick={() => onPick(status)}
              className={cn(
                'flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2 focus-ring',
                current === status && 'bg-accent-soft/70'
              )}
            >
              <Icon size={17} className={current === status ? 'text-accent-text' : 'text-muted'} />
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] text-ink">{t(labelKey)}</span>
                <span className="mt-0.5 block text-[11px] text-muted">{t(hintKey)}</span>
              </span>
              {current === status && (
                <span className="text-[10px] uppercase tracking-[0.12em] text-accent-text">{t('namaz.chooser.active')}</span>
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
          <X size={13} /> {t('namaz.chooser.remove')}
        </button>
      )}
    </Modal>
  )
}
