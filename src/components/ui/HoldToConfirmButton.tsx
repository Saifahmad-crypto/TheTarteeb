import { useRef, useState } from 'react'

interface HoldToConfirmButtonProps {
  label: string
  holdingLabel?: string
  durationMs?: number
  onConfirm: () => void
  className?: string
}

export function HoldToConfirmButton({
  label,
  holdingLabel = 'Hold…',
  durationMs = 900,
  onConfirm,
  className = ''
}: HoldToConfirmButtonProps) {
  const [holding, setHolding] = useState(false)
  const timerRef = useRef<number | null>(null)

  const start = () => {
    setHolding(true)
    timerRef.current = window.setTimeout(() => {
      setHolding(false)
      onConfirm()
    }, durationMs)
  }

  const cancel = () => {
    setHolding(false)
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  return (
    <button
      type="button"
      onPointerDown={start}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      className={`relative overflow-hidden rounded-full border border-danger/40 px-4 py-2 text-xs font-semibold text-danger select-none ${className}`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 bg-danger/15 transition-all"
        style={{
          width: holding ? '100%' : '0%',
          transitionDuration: holding ? `${durationMs}ms` : '150ms',
          transitionTimingFunction: 'linear'
        }}
      />
      <span className="relative z-10">{holding ? holdingLabel : label}</span>
    </button>
  )
}
