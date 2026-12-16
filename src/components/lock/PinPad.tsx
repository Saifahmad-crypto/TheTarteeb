import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Backspace } from '@phosphor-icons/react'
import { cn } from '../../lib/cn'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const

/**
 * Numeric PIN pad. Collects digits up to `maxLength` (6); auto-submits when
 * the entry reaches `expectedLength`. Keys are at least 44px tall/wide.
 */
export function PinPad({
  expectedLength,
  disabled = false,
  haptics = false,
  resetSignal = 0,
  onSubmit
}: {
  expectedLength?: number
  disabled?: boolean
  haptics?: boolean
  resetSignal?: number
  onSubmit: (pin: string) => void
}) {
  const { t } = useTranslation()
  const [entry, setEntry] = useState('')
  const [seenReset, setSeenReset] = useState(resetSignal)
  if (seenReset !== resetSignal) {
    setSeenReset(resetSignal)
    setEntry('')
  }

  function press(key: string) {
    if (disabled) return
    if (haptics && typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(8)
    if (key === 'back') {
      setEntry((current) => current.slice(0, -1))
      return
    }
    if (entry.length >= 6) return
    const next = entry + key
    setEntry(next)
    if (expectedLength && next.length >= expectedLength) onSubmit(next)
  }

  const dotCount = expectedLength ?? Math.max(entry.length, 4)

  return (
    <div className="w-full max-w-xs">
      <div className="mb-5 flex items-center justify-center gap-2" aria-hidden="true">
        {Array.from({ length: dotCount }, (_, i) => (
          <span
            key={i}
            className={cn(
              'h-3 w-3 rounded-full border transition-colors',
              i < entry.length ? 'border-accent bg-accent' : 'border-line bg-transparent'
            )}
          />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            disabled={disabled}
            onClick={() => press(key)}
            className="focus-ring min-h-[56px] min-w-[44px] rounded-[6px] border border-line bg-surface-2 text-xl font-medium tabular-nums text-ink transition-colors hover:border-accent/50 active:bg-accent-soft disabled:opacity-50"
          >
            {key}
          </button>
        ))}
        <span aria-hidden="true" />
        <button
          type="button"
          disabled={disabled}
          onClick={() => press('0')}
          className="focus-ring min-h-[56px] min-w-[44px] rounded-[6px] border border-line bg-surface-2 text-xl font-medium tabular-nums text-ink transition-colors hover:border-accent/50 active:bg-accent-soft disabled:opacity-50"
        >
          0
        </button>
        <button
          type="button"
          disabled={disabled || entry.length === 0}
          onClick={() => press('back')}
          aria-label={t('lock.deleteKey')}
          className="focus-ring grid min-h-[56px] min-w-[44px] place-items-center rounded-[6px] border border-line bg-surface-2 text-muted transition-colors hover:border-accent/50 hover:text-ink disabled:opacity-50"
        >
          <Backspace size={22} />
        </button>
      </div>
      {expectedLength == null && (
        <button
          type="button"
          disabled={disabled || entry.length < 4}
          onClick={() => onSubmit(entry)}
          className="focus-ring mt-3 min-h-[44px] w-full rounded-[6px] border border-accent bg-accent px-4 text-sm font-medium text-on-accent transition-colors hover:bg-accent-hover disabled:opacity-50"
        >
          {t('lock.continue')}
        </button>
      )}
    </div>
  )
}
