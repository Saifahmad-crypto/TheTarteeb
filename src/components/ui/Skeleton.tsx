import { useTranslation } from 'react-i18next'
import { cn } from '../../lib/cn'

/**
 * One shimmering placeholder block. It reuses `.skeleton-pulse`, which the
 * reduced-motion rules already silence, so it degrades to a static block.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('skeleton-pulse rounded-[6px] border border-line bg-surface-2/60', className)}
    />
  )
}

/**
 * Stand-in for a list card while its live query is still pending (polish 3),
 * so a data-heavy page shows calm placeholder rows instead of flashing its
 * empty state before the real rows arrive.
 */
export function ListSkeleton({ rows = 3, className }: { rows?: number; className?: string }) {
  const { t } = useTranslation()
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={t('common.loading')}
      className={cn('divide-y divide-line', className)}
    >
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3 px-4 py-3">
          <Skeleton className="h-7 w-7 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  )
}
