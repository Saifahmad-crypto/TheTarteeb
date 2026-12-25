import { useRef, useState, type ReactNode } from 'react'
import { cn } from '../../lib/cn'

interface HoldToConfirmProps {
  children: ReactNode
  onConfirm: () => void
  /** ms to hold before confirming */
  holdMs?: number
  disabled?: boolean
  className?: string
}

/**
 * Hold-to-confirm button: press and hold until the ring completes; releasing
 * early cancels. Used for destructive actions so an accidental tap can't
 * trigger them.
 */
export function HoldToConfirm({
  children,
  onConfirm,
  holdMs = 800,
  disabled = false,
  className
}: HoldToConfirmProps) {
  const [progress, setProgress] = useState(0)
  const timer = useRef<number | null>(null)
  const start = useRef<number>(0)

  const begin = () => {
    if (disabled) return
    start.current = Date.now()
    setProgress(0)
    timer.current = window.requestAnimationFrame(loop)
  }

  const loop = () => {
    const elapsed = Date.now() - start.current
    const p = Math.min(1, elapsed / holdMs)
    setProgress(p)
    if (p < 1) {
      timer.current = window.requestAnimationFrame(loop)
    } else {
      timer.current = null
      onConfirm()
    }
  }

  const end = () => {
    if (timer.current != null) {
      window.cancelAnimationFrame(timer.current)
      timer.current = null
    }
    setProgress(0)
  }

  const circumference = 2 * Math.PI * 10
  const offset = circumference * (1 - progress)

  return (
    <span
      className={cn('relative inline-flex items-center', className)}
      onPointerDown={begin}
      onPointerUp={end}
      onPointerLeave={end}
      onPointerCancel={end}
    >
      <button
        type="button"
        disabled={disabled}
        className={cn(
          'focus-ring min-h-[44px] px-4 label-text font-medium rounded-[2px] border transition-colors disabled:opacity-[var(--button-disabled-opacity)] disabled:cursor-not-allowed',
          disabled ? 'border-line text-muted' : 'border-danger bg-transparent text-danger hover:bg-danger/10 active:bg-danger/15'
        )}
      >
        {progress > 0 && (
          <svg
            className="shrink-0 mr-2"
            width="20"
            height="20"
            viewBox="0 0 20 20"
          >
            <circle
              cx="10"
              cy="10"
              r="10"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              className="text-danger opacity-60"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              style={{
                transition: progress === 0 ? 'none' : 'stroke-dashoffset 100ms linear'
              }}
            />
          </svg>
        )}
        {children}
      </button>
    </span>
  )
}
