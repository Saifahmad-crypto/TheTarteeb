import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowCounterClockwise, ChartBar, Check, Trash } from '@phosphor-icons/react'
import { db } from '../db/db'
import { deleteItem, reopenItem } from '../db/actions'
import type { Item, Page } from '../types'
import { dayHeading, isoToDateKey, timeOf } from '../lib/dates'
import { Card, SectionLabel } from '../components/ui/Card'
import { KindChip } from '../components/ui/KindChip'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { LocalNote } from './HomePage'

export function DonePage({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const [toDelete, setToDelete] = useState<Item | null>(null)
  const [deleting, setDeleting] = useState(false)

  const done = useLiveQuery(async () => {
    const rows = await db.items.toArray()
    return rows
      .filter((item) => item.done && item.completedAt != null && item.kind !== 'habit')
      .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
  }, []) ?? []

  const groups = new Map<string, Item[]>()
  for (const item of done) {
    const key = isoToDateKey(item.completedAt as string)
    const list = groups.get(key) ?? []
    list.push(item)
    groups.set(key, list)
  }
  const orderedGroups = [...groups.entries()].sort((a, b) => b[0].localeCompare(a[0]))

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
        <SectionLabel>Timeline</SectionLabel>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('week')}
            className="inline-flex items-center gap-1 text-[11px] text-ink transition-colors hover:text-accent focus-ring"
          >
            <ChartBar size={12} /> Hafta
          </button>
          <span className="text-[11px] tabular-nums text-muted">{done.length} done</span>
        </div>
      </div>

      {done.length === 0 ? (
        <Card>
          <div className="px-4 py-10 text-center">
            <p className="font-display text-lg">Abhi kuch done nahi.</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Koi task tick karo — yahan apne aap aa jayega.
            </p>
          </div>
        </Card>
      ) : (
        orderedGroups.map(([key, items]) => (
          <section key={key}>
            <div className="mb-2 flex items-center justify-between gap-3">
              <SectionLabel>{dayHeading(key)}</SectionLabel>
              <span className="text-[10px] tabular-nums text-muted">{items.length}</span>
            </div>
            <Card>
              <ul className="divide-y divide-line">
                {items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-success/40 bg-success/10 text-success">
                      <Check size={13} weight="bold" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] leading-snug text-muted line-through decoration-line">{item.title}</p>
                      <div className="mt-1 flex items-center gap-2.5">
                        <KindChip kind={item.kind} />
                        <span className="text-[10px] tabular-nums text-muted">
                          {item.completedAt ? timeOf(item.completedAt) : ''}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void reopenItem(item)}
                      aria-label="Wapas kholo"
                      title="Wapas kholo"
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-accent focus-ring"
                    >
                      <ArrowCounterClockwise size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setToDelete(item)}
                      aria-label="Delete karo"
                      title="Delete karo"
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

      <LocalNote />

      <ConfirmDialog
        open={toDelete != null}
        onClose={() => setToDelete(null)}
        onConfirm={() => void remove()}
        title="Hamesha ke liye delete?"
        body={<>“{toDelete?.title}” done log se bhi chala jayega.</>}
        confirmLabel="Haan, delete"
        tone="danger"
        busy={deleting}
      />
    </div>
  )
}
