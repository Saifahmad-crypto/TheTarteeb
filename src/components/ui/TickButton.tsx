import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Check } from '@phosphor-icons/react'
import { cn } from '../../lib/cn'

interface TickButtonProps {
  done?: boolean
  onToggle: () => void
  label?: string
  className?: string
  disabled?: boolean
  tone?: 'accent' | 'success'
}

/** Empty ring by default; fills red (or green) with a tick when completed. */
export function TickButton({ done = false, onToggle, label, className, disabled, tone = 'accent' }: TickButtonProps) {
  const { t } = useTranslation()
  const [flash, setFlash] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current)
    }
  }, [])

  function handle() {
    if (disabled) return
    if (done) {
      onToggle()
      return
    }
    if (flash) return
    // A light confirmation buzz on Android; silently ignored elsewhere.
    try {
      navigator.vibrate?.(10)
    } catch {
      // No haptics available.
    }
    setFlash(true)
    timer.current = window.setTimeout(() => {
      onToggle()
      setFlash(false)
    }, 240)
  }

  const checked = done || flash

  return (
    <button
      type="button"
      onClick={handle}
      disabled={disabled}
      aria-pressed={done}
      aria-label={done ? t('done.reopen') : (label ?? t('items.complete'))}
      className={cn(
        'grid h-11 w-11 shrink-0 place-items-center rounded-full transition-transform active:scale-95 focus-ring disabled:opacity-40',
        className
      )}
    >
      <span
        className={cn(
          'relative grid h-[22px] w-[22px] place-items-center rounded-full border-2 transition-colors',
          checked && (tone === 'success' ? 'tick-fill tick-fill-success' : 'tick-fill'),
          checked
            ? tone === 'success'
              ? 'border-success bg-success text-on-accent'
              : 'border-accent bg-accent text-on-accent'
            : tone === 'success'
              ? 'border-muted/80 text-muted hover:border-success hover:text-success'
              : 'border-muted/80 text-muted hover:border-accent hover:text-accent-text'
        )}
      >
        {checked && <Check weight="bold" size={14} className={cn(flash && !done && 'animate-tick')} />}
      </span>
    </button>
  )
}
