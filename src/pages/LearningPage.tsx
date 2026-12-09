import { useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BookOpen, Check, Play, Plus, Trash } from '@phosphor-icons/react'
import { db } from '../db/db'
import { addItem, completeItem, deleteItem, setLearningActive } from '../db/actions'
import type { Item } from '../types'
import { Card, SectionLabel } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { LocalNote } from './HomePage'

export function LearningPage() {
  const [title, setTitle] = useState('')
  const [adding, setAdding] = useState(false)
  const [toDelete, setToDelete] = useState<Item | null>(null)
  const [deleting, setDeleting] = useState(false)

  const items = useLiveQuery(async () => {
    const rows = await db.items.toArray()
    return rows
      .filter((item) => item.kind === 'learning' && !item.done)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  }, []) ?? []

  const active = items.find((item) => item.learningStatus === 'active')
  const queue = items.filter((item) => item.learningStatus !== 'active')

  async function submit(event: FormEvent) {
    event.preventDefault()
    const clean = title.trim()
    if (!clean) return
    setAdding(true)
    await addItem('learning', clean)
    setTitle('')
    setAdding(false)
  }

  async function remove() {
    if (!toDelete) return
    setDeleting(true)
    await deleteItem(toDelete.id)
    setDeleting(false)
    setToDelete(null)
  }

  return (
    <div className="space-y-5">
      {active ? (
        <Card className="rounded-[5px] border-success/40">
          <div className="px-4 pt-4">
            <SectionLabel>Abhi chal raha</SectionLabel>
            <h2 className="mt-2 font-display text-[22px] leading-tight">{active.title}</h2>
            <p className="mt-1.5 text-[11px] text-muted">Ek waqt me ek hi. Focus yahin.</p>
          </div>
          <div className="mt-4 flex items-center gap-2 border-t border-line px-4 py-3">
            <Button className="flex-1" onClick={() => void completeItem(active)}>
              <Check size={16} weight="bold" /> Ho gaya
            </Button>
            <Button variant="ghost" onClick={() => void setLearningActive(null)}>
              Roko
            </Button>
          </div>
        </Card>
      ) : (
        <Card>
          <div className="px-4 py-7 text-center">
            <BookOpen size={24} className="mx-auto text-line" />
            <p className="mt-2 text-sm text-muted">Abhi kuch nahi chal raha.</p>
            <p className="mt-0.5 text-[11px] text-muted">Queue se ek chunno aur shuru karo.</p>
          </div>
        </Card>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between gap-3">
          <SectionLabel>Queue</SectionLabel>
          <span className="text-[11px] tabular-nums text-muted">{queue.length}</span>
        </div>

        <Card>
          <form onSubmit={submit} className="flex items-center gap-2 border-b border-line px-3 py-3">
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Kya seekhna hai? Naya queue item…"
              maxLength={200}
              className="h-10"
            />
            <button
              type="submit"
              disabled={!title.trim() || adding}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-[2px] border border-accent bg-accent text-white transition-opacity hover:bg-accent-hover focus-ring disabled:opacity-40"
              aria-label="Learning add karo"
            >
              <Plus size={16} weight="bold" />
            </button>
          </form>

          {queue.length === 0 ? (
            <div className="px-4 py-6 text-center">
              <p className="text-sm text-muted">{active ? 'Queue khali hai.' : 'Abhi queue khali hai.'}</p>
              <p className="mt-0.5 text-[11px] text-muted">Jab seekhna ho, upar add kar do.</p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {queue.map((item) => (
                <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line text-muted">
                    <BookOpen size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] leading-snug text-ink">{item.title}</p>
                    <span className="mt-0.5 block text-[10px] uppercase tracking-[0.16em] text-muted">Queue</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void setLearningActive(item.id)}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[2px] border border-line px-2.5 text-[11px] uppercase tracking-[0.12em] text-muted transition-colors hover:border-success/60 hover:text-success focus-ring"
                  >
                    <Play size={11} weight="fill" /> Shuru
                  </button>
                  <button
                    type="button"
                    onClick={() => setToDelete(item)}
                    aria-label="Delete karo"
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-danger focus-ring"
                  >
                    <Trash size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      <p className="px-1 text-[11px] leading-relaxed text-muted">
        Queue me sirf ek item active rehta hai. Baaki intezaar karte hain — bina guilt ke.
      </p>

      <LocalNote />

      <ConfirmDialog
        open={toDelete != null}
        onClose={() => setToDelete(null)}
        onConfirm={() => void remove()}
        title="Queue se hatao?"
        body={<>“{toDelete?.title}” queue se chala jayega.</>}
        confirmLabel="Haan, hatao"
        tone="danger"
        busy={deleting}
      />
    </div>
  )
}
