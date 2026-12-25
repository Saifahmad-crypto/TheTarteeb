import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('relative rounded-sm border border-line/40 bg-surface/80 backdrop-blur-md shadow-soft', className)}>
      {children}
    </div>
  )
}

export function SectionLabel({ children, className, icon }: { children: ReactNode; className?: string; icon?: ReactNode }) {
  return (
    <div className={cn('ui-chrome flex items-center gap-2 label-text font-semibold text-ink', className)}>
      {icon ?? <span className="h-1.5 w-1.5 shrink-0 bg-accent" aria-hidden="true" />}
      {children}
    </div>
  )
}
