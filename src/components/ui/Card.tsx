import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('paper relative rounded-sm border border-line shadow-paper', className)}>
      {children}
    </div>
  )
}

export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('ui-chrome flex items-center gap-2 label-text font-semibold uppercase tracking-label text-ink', className)}>
      <span className="h-1.5 w-1.5 shrink-0 bg-accent" aria-hidden="true" />
      {children}
    </div>
  )
}
