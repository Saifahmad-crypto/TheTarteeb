import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '../../lib/cn'

interface AnimatedCheckboxProps {
  checked: boolean
  onChange: (value: boolean) => void
  'aria-label'?: string
  size?: 'sm' | 'md'
  className?: string
}

/**
 * Checkbox with draw animation: when checked, the checkmark draws itself
 * in a premium, minimal style. Respects prefers-reduced-motion.
 */
export function AnimatedCheckbox({
  checked,
  onChange,
  'aria-label': ariaLabel,
  size = 'md',
  className
}: AnimatedCheckboxProps) {
  const isReduced = useReducedMotion()
  const checkSize = size === 'sm' ? 12 : 16

  return (
    <motion.button
      type="button"
      onClick={() => onChange(!checked)}
      whileTap={!isReduced ? { scale: 0.9 } : undefined}
      whileHover={!isReduced ? { scale: 1.05 } : undefined}
      className={cn(
        'flex items-center justify-center rounded-xs border focus-ring disabled:cursor-not-allowed disabled:opacity-[var(--button-disabled-opacity)]',
        checked
          ? 'border-accent bg-accent text-on-accent hover:bg-accent-hover'
          : 'border-line text-muted hover:border-accent/50 hover:bg-surface-2',
        className
      )}
      aria-label={ariaLabel}
      aria-checked={checked}
    >
      <motion.svg
        width={checkSize}
        height={checkSize}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        animate={{
          strokeDashoffset: checked ? 0 : 24,
          transition: isReduced
            ? { duration: 0 }
            : { duration: 0.4, ease: [0.25, 0.46, 0.45, 0.94] },
        }}
        style={{ strokeDasharray: '24px' }}
        className={cn(
          'transition-opacity duration-200',
          checked ? 'opacity-100' : 'opacity-0'
        )}
      >
        <polyline points="20 6 9 17 4 12" />
      </motion.svg>
    </motion.button>
  )
}
