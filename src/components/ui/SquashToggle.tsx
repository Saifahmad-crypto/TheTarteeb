import { motion, useReducedMotion } from 'framer-motion'

interface SquashToggleProps {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  className?: string
}

export function SquashToggle({ checked, onChange, label, className = '' }: SquashToggleProps) {
  const reduced = useReducedMotion()

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border border-line p-0.5 transition-colors ${
        checked ? 'bg-accent' : 'bg-surface-2'
      } ${className}`}
    >
      <motion.span
        layout
        transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 28 }}
        whileTap={reduced ? undefined : { scaleX: 1.25, scaleY: 0.85 }}
        className="h-5 w-5 rounded-full bg-surface shadow-sm"
        style={{ marginLeft: checked ? 'auto' : '0' }}
      />
    </button>
  )
}
