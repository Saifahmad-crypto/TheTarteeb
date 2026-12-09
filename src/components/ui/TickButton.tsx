import { useEffect, useRef, useState } from 'react'
import { Check } from '@phosphor-icons/react'
import { cn } from '../../lib/cn'

interface TickButtonProps {
  done?: boolean
  onToggle: () => void
  label?: string
  className?: string
  disabled?: boolean
}

/** Small circular tick with a soft "tick" pop before the item leaves the list. */
export function TickButton({ done = false, onToggle, label = 'Ho gaya', className, disabled }: TickButtonProps) {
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
      aria-label={done ? 'Wapas kholo' : label}
      className={cn(
        'grid h-8 w-8 shrink-0 place-items-center rounded-full border transition-colors focus-lamp disabled:opacity-40',
        checked
          ? 'border-sage bg-sage text-ink'
          : 'border-field-line text-muted hover:border-amber/60 hover:text-amber',
        className
      )}
    >
      {checked ? (
        <Check weight="bold" size={16} className={cn(flash && !done && 'animate-tick')} />
      ) : (
        <span className="h-1.5 w-1.5 rounded-[1px] bg-current" aria-hidden="true" />
      )}
    </button>
  )
}
