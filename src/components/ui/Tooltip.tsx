import { useState } from 'react'
import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '../../lib/cn'

interface TooltipProps {
  children: ReactNode
  label: string
  delay?: number
  className?: string
}

/**
 * Tooltip wrapper with fade + slide entrance. Shows above the trigger on
 * hover/focus with a subtle slide-down motion. Respects
 * prefers-reduced-motion.
 */
export function Tooltip({ children, label, delay = 0, className }: TooltipProps) {
  const [visible, setVisible] = useState(false)
  const isReduced = useReducedMotion()

  return (
    <div
      className="relative inline-block"
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{
            duration: isReduced ? 0 : 0.15,
            delay: isReduced ? 0 : delay,
            ease: [0.25, 0.46, 0.45, 0.94],
          }}
          className={cn(
            'absolute z-[60] bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1.5 rounded-xs bg-surface/90 backdrop-blur-md border border-line/50 text-[10px] leading-none uppercase tracking-wider text-muted shadow-paper pointer-events-none whitespace-nowrap',
            className
          )}
        >
          {label}
        </motion.div>
      )}
    </div>
  )
}
