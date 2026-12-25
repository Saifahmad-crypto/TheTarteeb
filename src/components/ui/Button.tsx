import type { ButtonHTMLAttributes } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '../../lib/cn'

type Variant = 'primary' | 'ghost' | 'quiet' | 'danger'
type Size = 'sm' | 'md'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  /** While true the label is replaced by an in-place progress ring so the
     button morphs into a progress indicator without shifting layout. */
  busy?: boolean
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
  ...props
}: ButtonProps) {
  const { t } = useTranslation()
  return (
    <button
      type={type}
      disabled={busy || disabled}
      className={cn(
        'inline-flex items-center justify-center rounded-xs border font-medium transition-[color,background-color,border-color,transform] duration-fast ease-out active:scale-[0.98] focus-ring disabled:cursor-not-allowed disabled:opacity-[var(--button-disabled-opacity)]',
        VARIANTS[variant],
        SIZES[size],
        busy && 'cursor-wait',
        className
      )}
      {...props}
    >
      {busy ? (
        <span className="flex items-center gap-1.5 label-text font-medium">
          <span aria-hidden="true" className="busy-spinner shrink-0" />
          {t('common.busy')}
        </span>
      ) : (
        children
      )}
    </button>
  )
}
