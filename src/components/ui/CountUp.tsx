import { useEffect, useState } from 'react'
import { useReducedMotion } from 'framer-motion'

interface CountUpProps {
  value: number
  durationMs?: number
  className?: string
}

export function CountUp({ value, durationMs = 280, className = '' }: CountUpProps) {
  const reduced = useReducedMotion()
  const [display, setDisplay] = useState(value)

  useEffect(() => {
    if (reduced || durationMs <= 0) {
      setDisplay(value)
      return
    }
    const start = display
    const diff = value - start
    if (diff === 0) return

    let frame = 0
    const startTime = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs)
      const eased = 1 - Math.pow(1 - t, 3)
      setDisplay(Math.round(start + diff * eased))
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, durationMs, reduced])

  return <span className={`tabular-nums ${className}`}>{display}</span>
}
