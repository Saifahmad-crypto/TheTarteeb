import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('paper relative rounded-[3px] border border-line shadow-paper', className)}>
      {children}
    </div>
  )
}

export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.22em] text-muted', className)}>
      <span className="h-1.5 w-1.5 shrink-0 bg-amber" aria-hidden="true" />
      {children}
    </div>
  )
}
