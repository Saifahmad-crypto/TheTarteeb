import { useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { CaretDown, Check, CheckSquare, Plus, Trash } from '@phosphor-icons/react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  addSubtask,
  deleteSubtask,
  getSubtasks,
  updateSubtask
} from '../../db/actions'
import { MAX_SUBTASKS } from './subtasks'
import { cn } from '../../lib/cn'
import { Input } from '../../components/ui/Input'

export function SubtaskChecklist({ itemId }: { itemId: number }) {
  const { t } = useTranslation()
  const isReduced = useReducedMotion()
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editingTitle, setEditingTitle] = useState('')
  const subtasks = useLiveQuery(() => getSubtasks(itemId), [itemId]) ?? []
  const done = subtasks.filter((subtask) => subtask.done).length
  const full = subtasks.length >= MAX_SUBTASKS

  async function add(event: FormEvent) {
    event.preventDefault()
    const clean = title.trim()
    if (!clean || full) return
    await addSubtask(itemId, clean)
    setTitle('')
  }

  async function saveRename() {
    if (editingId == null) return
    const clean = editingTitle.trim()
    if (clean) await updateSubtask(editingId, { title: clean })
    setEditingId(null)
    setEditingTitle('')
  }

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full bg-accent-soft px-3.5 py-1 label-text font-medium text-accent-text transition-colors hover:bg-accent/15 focus-ring"
      >
        <CheckSquare size={14} weight="bold" className="shrink-0" />
        <span>{subtasks.length > 0 ? t('subtasks.count', { done, total: subtasks.length }) : t('subtasks.addShort')}</span>
        <CaretDown size={12} className={cn('shrink-0 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="mt-2 rounded-sm border border-line/60 bg-page/70 px-2.5 py-2">
          {full && (
            <p className="px-1 pb-1 label-text text-muted">{t('subtasks.limit', { count: MAX_SUBTASKS })}</p>
          )}

          {subtasks.length > 0 && (
            <ul className="space-y-1">
              {subtasks.map((subtask) => (
                <li key={subtask.id} className="flex items-start gap-1">
                  <motion.button
                    type="button"
                    onClick={() => void updateSubtask(subtask.id!, { done: !subtask.done })}
                    whileTap={!isReduced ? { scale: 0.85 } : undefined}
                    aria-label={subtask.done ? t('subtasks.markOpen') : t('subtasks.markDone')}
                    className={cn(
                      'grid h-11 w-11 shrink-0 place-items-center rounded-full transition-colors focus-ring',
                      subtask.done ? 'text-success' : 'text-muted hover:text-accent-text'
                    )}
                  >
                    <span
                      className={cn(
                        'grid h-[18px] w-[18px] place-items-center rounded-[5px] border',
                        subtask.done ? 'border-success bg-success/15' : 'border-muted/60'
                      )}
                    >
                      {subtask.done && <Check size={12} weight="bold" />}
                    </span>
                  </motion.button>

                  {editingId === subtask.id ? (
                    <Input
                      value={editingTitle}
                      onChange={(event) => setEditingTitle(event.target.value)}
                      onBlur={() => void saveRename()}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') void saveRename()
                        if (event.key === 'Escape') setEditingId(null)
                      }}
                      autoFocus
                      maxLength={200}
                      className="h-11 min-w-0 flex-1"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(subtask.id!)
                        setEditingTitle(subtask.title)
                      }}
                      className={cn(
                        'min-h-[44px] min-w-0 flex-1 selectable break-words rounded-xs px-1 py-2 text-left text-sm focus-ring',
                        subtask.done ? 'text-muted line-through decoration-line' : 'text-ink'
                      )}
                    >
                      {subtask.title}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void deleteSubtask(subtask.id!)}
                    aria-label={t('subtasks.delete')}
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted transition-colors hover:text-danger focus-ring"
                  >
                    <Trash size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {!full && (
            <form onSubmit={add} className="flex items-center gap-1 pt-1">
              <Input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder={t('subtasks.placeholder')}
                maxLength={200}
                className="h-11 min-w-0 flex-1"
              />
              <button
                type="submit"
                disabled={!title.trim()}
                aria-label={t('subtasks.add')}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xs border border-accent/40 bg-accent/10 text-accent-text transition-colors hover:bg-accent/15 disabled:cursor-not-allowed disabled:opacity-[var(--button-disabled-opacity)] focus-ring"
              >
                <Plus size={16} weight="bold" />
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  )
}
