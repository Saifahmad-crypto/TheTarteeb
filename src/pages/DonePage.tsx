import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { ArrowCounterClockwise, ChartBar, Check, Trash } from '@phosphor-icons/react'
import { db } from '../db/db'
import { deleteItem, reopenItem } from '../db/actions'
import type { Item, Page } from '../types'
import { dayHeading, isoToDateKey, timeOf } from '../lib/dates'
import { Card, SectionLabel } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { ListSkeleton } from '../components/ui/Skeleton'
import { KindChip } from '../components/ui/KindChip'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { ShowMore } from '../components/ui/ShowMore'

export function DonePage({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const { t } = useTranslation()
  const [toDelete, setToDelete] = useState<Item | null>(null)
  const [deleting, setDeleting] = useState(false)

  const doneQuery = useLiveQuery(async () => {
    // completedAt is indexed: finished rows come back newest-first without
    // touching open tasks.
    const rows = await db.items.where('completedAt').above('').reverse().toArray()
    return rows.filter((item) => item.done && item.kind !== 'habit')
  }, [])
  const done = doneQuery ?? []
  const subtaskCounts = useLiveQuery(async () => {
    const all = await db.subtasks.toArray()
    const counts = new Map<number, { total: number; done: number }>()
    for (const subtask of all) {
      const current = counts.get(subtask.itemId) ?? { total: 0, done: 0 }
      current.total += 1
      if (subtask.done) current.done += 1
      counts.set(subtask.itemId, current)
    }
    return counts
  }, []) ?? new Map<number, { total: number; done: number }>()
  const dailyNotes = useLiveQuery(async () => {
    const rows = await db.dailyNotes.toArray()
    return new Map(rows.map((row) => [row.date, row.note]))
  }, []) ?? new Map<string, string>()

  const groups = new Map<string, Item[]>()
  for (const item of done) {
    const key = isoToDateKey(item.completedAt as string)
    const list = groups.get(key) ?? []
    list.push(item)
    groups.set(key, list)
  }
  const orderedGroups = [...groups.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  const [visibleDays, setVisibleDays] = useState(30)
  const visibleGroups = orderedGroups.slice(0, visibleDays)
  const hiddenDays = Math.max(0, orderedGroups.length - visibleDays)

  async function remove() {
    if (!toDelete) return
    setDeleting(true)
    await deleteItem(toDelete.id)
    setDeleting(false)
    setToDelete(null)
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <SectionLabel>{t('done.section')}</SectionLabel>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('week')}
            className="inline-flex items-center gap-1 label-text text-ink transition-colors hover:text-accent-text focus-ring"
          >
            <ChartBar size={12} /> {t('done.week')}
          </button>
          {doneQuery !== undefined && (
            <span className="label-text tabular-nums text-muted">{t('done.count', { count: done.length })}</span>
          )}
        </div>
      </div>

      {doneQuery === undefined ? (
        <Card>
          <ListSkeleton rows={4} />
        </Card>
      ) : done.length === 0 ? (
        <Card>
          <EmptyState kind="done" onAction={() => onNavigate('home')} />
        </Card>
      ) : (
        visibleGroups.map(([key, items]) => (
          <section key={key}>
            <div className="mb-2 flex items-center justify-between gap-3">
              <SectionLabel>{dayHeading(key)}</SectionLabel>
              <span className="label-text tabular-nums text-muted">{items.length}</span>
            </div>
            {dailyNotes.get(key) && (
              <p className="mb-2 border-l-2 border-accent pl-3 label-text italic leading-relaxed text-muted">
                {dailyNotes.get(key)}
              </p>
            )}
            <Card>
              <ul className="divide-y divide-line">
                {items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-success/40 bg-success/10 text-success">
                      <Check size={13} weight="bold" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="selectable truncate text-sm leading-snug text-muted line-through decoration-line">{item.title}</p>
                      <div className="mt-1 flex items-center gap-2.5">
                        <KindChip kind={item.kind} />
                        <span className="label-text tabular-nums text-muted">
                          {item.completedAt ? timeOf(item.completedAt) : ''}
                        </span>
                        {subtaskCounts.get(item.id) ? (
                          <span className="label-text tabular-nums text-muted">│ {subtaskCounts.get(item.id)!.done}/{subtaskCounts.get(item.id)!.total}</span>
                        ) : null}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void reopenItem(item)}
                      aria-label={t('done.reopen')}
                      title={t('done.reopen')}
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-accent-text focus-ring"
                    >
                      <ArrowCounterClockwise size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setToDelete(item)}
                      aria-label={t('done.delete')}
                      title={t('done.delete')}
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-danger focus-ring"
                    >
                      <Trash size={15} />
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        ))
      )}
      {hiddenDays > 0 && (
        <ShowMore
          label={t('done.moreDays', { count: hiddenDays })}
          onClick={() => setVisibleDays((value) => value + 30)}
        />
      )}

      <ConfirmDialog
        open={toDelete != null}
        onClose={() => setToDelete(null)}
        onConfirm={() => void remove()}
        title={t('done.confirmTitle')}
        body={<>{t('done.confirmBody', { title: toDelete?.title })}</>}
        confirmLabel={t('done.confirm')}
        tone="danger"
        busy={deleting}
      />
    </div>
  )
}
