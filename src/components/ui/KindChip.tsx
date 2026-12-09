import type { ItemKind } from '../../types'
import { cn } from '../../lib/cn'

export const KIND_META: Record<ItemKind, { label: string; dot: string }> = {
  task: { label: 'Task', dot: 'bg-accent' },
  deadline: { label: 'Deadline', dot: 'bg-danger' },
  habit: { label: 'Habit', dot: 'bg-success' },
  lecture: { label: 'Lecture', dot: 'bg-ink' },
  project: { label: 'Project', dot: 'bg-muted' },
  learning: { label: 'Seekhna', dot: 'bg-success' }
}

export function KindChip({ kind, className }: { kind: ItemKind; className?: string }) {
  const meta = KIND_META[kind]
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-muted', className)}>
      <span className={cn('h-1.5 w-1.5 rounded-[1px]', meta.dot)} aria-hidden="true" />
      {meta.label}
    </span>
  )
}
