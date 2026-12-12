import { useTranslation } from 'react-i18next'
import type { ItemKind } from '../../types'
import { cn } from '../../lib/cn'

export const KIND_DOT: Record<ItemKind, string> = {
  task: 'bg-accent',
  deadline: 'bg-danger',
  habit: 'bg-success',
  lecture: 'bg-ink',
  project: 'bg-muted',
  learning: 'bg-success'
}

export function KindChip({ kind, className }: { kind: ItemKind; className?: string }) {
  const { t } = useTranslation()
  return (
    <span className={cn('ui-chrome inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-muted', className)}>
      <span className={cn('h-1.5 w-1.5 rounded-[1px]', KIND_DOT[kind])} aria-hidden="true" />
      {t(`items.kinds.${kind}`)}
    </span>
  )
}
