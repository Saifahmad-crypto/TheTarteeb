import { useEffect, useState } from 'react'
import { cn } from '../../lib/cn'

interface ToggleProps {
  label: string
  description: string
  checked: boolean
  onChange: (value: boolean) => void
}

export function Toggle({ label, description, checked, onChange }: ToggleProps) {
  // Toggle squash: on state change the track briefly compresses so the thumb
  // feels like it slams into the end instead of gliding past it.
  const [squashed, setSquashed] = useState(false)
  useEffect(() => {
    setSquashed(true)
    const id = window.setTimeout(() => setSquashed(false), 150)
    return () => window.clearTimeout(id)
  }, [checked])

  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3">
      <span className="min-w-0">
        <span className="block label-text text-ink">{label}</span>
        <span className="mt-0.5 block label-text leading-relaxed text-muted">{description}</span>
      </span>
      <span
        data-state={checked ? 'on' : 'off'}
        data-squashed={squashed ? 'true' : undefined}
        className={cn(
          'relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200',
          checked ? 'bg-accent' : 'bg-line'
        )}
        aria-hidden="true"
      >
        <span
          className={cn(
            'absolute top-[3px] h-[18px] w-[18px] rounded-full bg-surface shadow-paper transition-transform duration-200 ease-out',
            checked ? 'left-[22px]' : 'left-[3px]'
          )}
        />
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="sr-only"
        aria-label={label}
      />
    </label>
  )
}
