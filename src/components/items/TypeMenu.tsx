import { useEffect, useState } from 'react'
import {
  Books,
  CalendarBlank,
  CheckSquare,
  FolderSimple,
  PlayCircle,
  Repeat,
  Trash
} from '@phosphor-icons/react'
import type { Item, ItemKind } from '../../types'
import { addDays, todayKey } from '../../lib/dates'
import { assignToProject, deleteItem, setItemKind } from '../../db/actions'
import { KIND_META } from '../ui/KindChip'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { cn } from '../../lib/cn'

const TYPE_OPTIONS: Array<{ kind: ItemKind; Icon: typeof CheckSquare }> = [
  { kind: 'task', Icon: CheckSquare },
  { kind: 'deadline', Icon: CalendarBlank },
  { kind: 'habit', Icon: Repeat },
  { kind: 'lecture', Icon: PlayCircle },
  { kind: 'project', Icon: FolderSimple },
  { kind: 'learning', Icon: Books }
]

interface TypeMenuProps {
  item: Item | null
  projects: Item[]
  open: boolean
  onClose: () => void
}

type Step = 'types' | 'deadline' | 'delete'

export function TypeMenu({ item, projects, open, onClose }: TypeMenuProps) {
  const [step, setStep] = useState<Step>('types')
  const [due, setDue] = useState(addDays(todayKey(), 3))
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) {
      setStep('types')
      setDue(addDays(todayKey(), 3))
      setBusy(false)
    }
  }, [open])

  if (!item) return null

  async function moveTo(kind: ItemKind) {
    if (!item) return
    if (kind === 'deadline') {
      setStep('deadline')
      return
    }
    if (kind === item.kind) {
      onClose()
      return
    }
    setBusy(true)
    await setItemKind(item.id, kind)
    setBusy(false)
    onClose()
  }

  async function makeDeadline() {
    if (!item) return
    setBusy(true)
    await setItemKind(item.id, 'deadline', { dueDate: due })
    setBusy(false)
    onClose()
  }

  async function moveToProject(projectId: number | null) {
    if (!item) return
    setBusy(true)
    await assignToProject(item.id, projectId)
    setBusy(false)
    onClose()
  }

  async function remove() {
    if (!item) return
    setBusy(true)
    await deleteItem(item.id)
    setBusy(false)
    onClose()
  }

  const projectList = projects.filter((project) => !project.done)

  return (
    <Modal open={open} onClose={onClose} title={step === 'delete' ? 'Pakka delete?' : 'Isko kya banana hai?'} subtitle={step === 'delete' ? undefined : item.title}>
      {step === 'types' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-2">
            {TYPE_OPTIONS.map(({ kind, Icon }) => (
              <button
                key={kind}
                type="button"
                disabled={busy}
                onClick={() => moveTo(kind)}
                className={cn(
                  'flex items-center gap-2.5 rounded-[2px] border px-3 py-2.5 text-left text-sm transition-colors focus-ring disabled:opacity-50',
                  item.kind === kind
                    ? 'border-accent/40 bg-accent-soft text-ink'
                    : 'border-line text-ink/90 hover:border-accent/40 hover:bg-surface-2'
                )}
              >
                <Icon size={18} className={item.kind === kind ? 'text-accent' : 'text-muted'} />
                {KIND_META[kind].label}
              </button>
            ))}
          </div>

          {(projectList.length > 0 || item.projectId != null) && (
            <div>
              {projectList.length > 0 && (
                <>
                  <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-muted">Project me daalo</p>
                  <div className="divide-y divide-line border border-line">
                    {projectList.map((project) => (
                      <button
                        key={project.id}
                        type="button"
                        disabled={busy}
                        onClick={() => moveToProject(project.id)}
                        className={cn(
                          'flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-2 focus-ring disabled:opacity-50',
                          item.projectId === project.id ? 'text-accent' : 'text-ink/90'
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <FolderSimple size={16} className="shrink-0 text-muted" />
                          <span className="truncate">{project.title}</span>
                        </span>
                        {item.projectId === project.id && <span className="text-[10px] uppercase tracking-wider">abhi</span>}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {item.projectId != null && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => moveToProject(null)}
                  className="mt-2 text-xs text-muted underline decoration-line underline-offset-4 hover:text-ink"
                >
                  Project se hatao
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setStep('delete')}
            className="flex w-full items-center gap-2 border-t border-line pt-3 text-sm text-danger/90 hover:text-danger"
          >
            <Trash size={16} /> Delete karo
          </button>
        </div>
      )}

      {step === 'deadline' && (
        <div className="space-y-4">
          <p className="text-sm text-muted">Kab tak karna hai?</p>
          <Input type="date" value={due} onChange={(event) => setDue(event.target.value)} />
          <div className="flex gap-2">
            <Button variant="ghost" className="flex-1" onClick={() => setStep('types')} disabled={busy}>
              Wapas
            </Button>
            <Button className="flex-1" onClick={makeDeadline} disabled={busy || !due}>
              {busy ? 'Ruko…' : 'Deadline banao'}
            </Button>
          </div>
        </div>
      )}

      {step === 'delete' && (
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-muted">
            “{item.title}” hamesha ke liye chala jayega. Backup hai to theek, warna wapas nahi aayega.
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setStep('types')} disabled={busy}>
              Nahi, wapas
            </Button>
            <Button variant="danger" onClick={remove} disabled={busy}>
              {busy ? 'Delete ho raha…' : 'Haan, delete'}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
