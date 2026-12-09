import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

type Variant = 'primary' | 'ghost' | 'quiet' | 'danger'
type Size = 'sm' | 'md'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
}

const VARIANTS: Record<Variant, string> = {
  primary: 'border-accent bg-accent text-white hover:bg-accent-hover',
  ghost: 'border-line bg-transparent text-ink hover:border-accent/50 hover:text-accent',
  quiet: 'border-transparent bg-surface-2 text-muted hover:text-ink',
  danger: 'border-danger/40 bg-transparent text-danger hover:bg-danger/10'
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
        'inline-flex items-center justify-center rounded-[2px] border font-medium transition-colors focus-ring disabled:cursor-not-allowed disabled:opacity-40',
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...props}
    />
  )
}
