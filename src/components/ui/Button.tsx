import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

type Variant = 'primary' | 'ghost' | 'quiet' | 'danger'
type Size = 'sm' | 'md'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
}

const VARIANTS: Record<Variant, string> = {
  primary: 'border-accent bg-accent text-on-accent hover:bg-accent-hover active:bg-accent-pressed',
  ghost: 'border-line bg-transparent text-ink hover:border-accent/50 hover:text-accent-text active:bg-surface-2',
  quiet: 'border-transparent bg-surface-2 text-muted hover:text-ink active:bg-line',
  danger: 'border-danger/40 bg-transparent text-danger hover:bg-danger/10 active:bg-danger/15'
}

const SIZES: Record<Size, string> = {
  sm: 'h-8 gap-1.5 px-3 text-[13px]',
  md: 'h-11 gap-2 px-4 text-sm'
}

export function Button({ variant = 'primary', size = 'md', className, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center rounded-xs border font-medium transition-colors duration-fast ease-out active:translate-y-px focus-ring disabled:cursor-not-allowed disabled:opacity-[var(--button-disabled-opacity)]',
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...props}
    />
  )
}
