import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '../../lib/cn'

interface ToggleProps {
  label: string
  description: string
  checked: boolean
  onChange: (value: boolean) => void
}

export function Toggle({ label, description, checked, onChange }: ToggleProps) {
  const isReduced = useReducedMotion()
  const [squash, setSquash] = useState(0)

  const handleChange = (value: boolean) => {
    if (!isReduced) {
      setSquash(1)
      setTimeout(() => setSquash(0), 120)
    }
    onChange(value)
  }

  const trackStyle = isReduced
    ? {}
    : {
        scale: 1 - squash * 0.08,
        transition: { type: 'spring', stiffness: 500, damping: 25 },
      }

  // Thumb sits at left-[3px] by default; translate by 19px to reach left-[22px] when checked.
  const thumbX = checked ? 19 : 0

  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3">
      <span className="min-w-0">
        <span className="block label-text text-ink">{label}</span>
        <span className="mt-0.5 block label-text leading-relaxed text-muted">{description}</span>
      </span>
      <motion.span
        whileTap={!isReduced ? { scale: 0.96 } : undefined}
        animate={trackStyle}
        data-state={checked ? 'on' : 'off'}
        className={cn(
          'relative h-6 w-11 shrink-0 rounded-full',
          checked ? 'bg-accent' : 'bg-line'
        )}
        aria-hidden="true"
      >
        <motion.span
          animate={{
            x: thumbX,
            transition: isReduced
              ? { duration: 0 }
              : { type: 'spring', stiffness: 400, damping: 25 },
          }}
          className="absolute top-[3px] h-[18px] w-[18px] rounded-full bg-surface shadow-paper left-[3px]"
        />
      </motion.span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => handleChange(event.target.checked)}
        className="sr-only"
        aria-label={label}
      />
    </label>
  )
}
