import { useTranslation } from 'react-i18next'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '../../lib/cn'

type Variant = 'primary' | 'ghost' | 'quiet' | 'danger'
type Size = 'sm' | 'md'

interface ButtonProps {
  variant?: Variant
  size?: Size
  /** While true the label is replaced by an in-place progress ring so the
     button morphs into a progress indicator without shifting layout. */
  busy?: boolean
  children?: React.ReactNode
  className?: string
  disabled?: boolean
  type?: 'button' | 'submit' | 'reset'
  onClick?(event: React.MouseEvent<HTMLButtonElement>): void
  onBlur?(event: React.FocusEvent<HTMLButtonElement>): void
  onFocus?(event: React.FocusEvent<HTMLButtonElement>): void
  onMouseEnter?(event: React.MouseEvent<HTMLButtonElement>): void
  onMouseLeave?(event: React.MouseEvent<HTMLButtonElement>): void
  'aria-label'?: string
  id?: string
  title?: string
}

const VARIANTS: Record<Variant, string> = {
  primary: 'border-accent bg-accent text-on-accent hover:bg-accent-hover active:bg-accent-pressed',
  // Ghost stays quiet so the one primary action per screen leads (UI 3);
  // the border appears on hover/focus without shifting layout.
  ghost: 'border-transparent bg-transparent text-muted hover:border-accent/50 hover:bg-surface-2 hover:text-accent-text active:bg-surface-2',
  quiet: 'border-transparent bg-surface-2 text-muted hover:text-ink active:bg-line',
  danger: 'border-danger/40 bg-transparent text-danger hover:bg-danger/10 active:bg-danger/15'
}

const SIZES: Record<Size, string> = {
  sm: 'h-8 gap-1.5 px-3 label-text',
  md: 'h-11 gap-2 px-4 text-sm'
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  busy = false,
  disabled = false,
  children,
  onClick,
  onBlur,
  onFocus,
  onMouseEnter,
  onMouseLeave,
  'aria-label': ariaLabel,
  id,
  title
}: ButtonProps) {
  const { t } = useTranslation()
  const isReduced = useReducedMotion()

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || busy) return
    onClick?.(event)
  }

  return (
    <motion.button
      type={type}
      disabled={busy || disabled}
      onClick={handleClick}
      onBlur={onBlur}
      onFocus={onFocus}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      whileTap={!isReduced && !busy && !disabled ? { scale: 0.96 } : undefined}
      whileHover={!isReduced && !busy && !disabled ? { scale: 1.02 } : undefined}
      className={cn(
        'inline-flex items-center justify-center rounded-full border font-medium focus-ring disabled:cursor-not-allowed disabled:opacity-[var(--button-disabled-opacity)]',
        VARIANTS[variant],
        SIZES[size],
        busy && 'cursor-wait',
        !isReduced && 'transition-transform duration-100',
        className
      )}
      id={id}
      title={title}
      aria-label={ariaLabel}
    >
      {busy ? (
        <span className="flex items-center gap-1.5 label-text font-medium">
          <span aria-hidden="true" className="busy-spinner shrink-0" />
          {t('common.busy')}
        </span>
      ) : (
        children
      )}
    </motion.button>
  )
}
