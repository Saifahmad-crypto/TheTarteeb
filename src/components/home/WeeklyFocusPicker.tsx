import { useLiveQuery } from 'dexie-react-hooks'
import { PushPin } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { setWeeklyFocus } from '../../lib/weeklyFocus'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'

interface WeeklyFocusPickerProps {
  open: boolean
  weekStart: string
  onClose: () => void
}

export function WeeklyFocusPicker({ open, weekStart, onClose }: WeeklyFocusPickerProps) {
  const projects = useLiveQuery(async () => {
    const rows = await db.items.toArray()
    return rows
      .filter((item) => item.kind === 'project' && !item.done)
      .sort((a, b) => a.title.localeCompare(b.title))
  }, []) ?? []

  async function pick(projectId: number | null) {
    await setWeeklyFocus(projectId, weekStart)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Is hafte ka focus kya hai?"
      subtitle="Ek project. Baaki paused, delete nahi."
    >
      {projects.length === 0 ? (
        <div className="border border-line px-4 py-6 text-center">
          <p className="text-sm text-muted">Abhi koi project nahi.</p>
          <p className="mt-1 text-[11px] text-muted">Projects tab se pehle ek project banao.</p>
        </div>
      ) : (
        <ul className="max-h-[50dvh] divide-y divide-line overflow-y-auto border border-line">
          {projects.map((project) => (
            <li key={project.id}>
              <button
                type="button"
                onClick={() => void pick(project.id)}
                className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-surface-2 focus-ring"
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line text-accent">
                  <PushPin size={13} weight="fill" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-ink">{project.title}</span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted">
                    {project.nextStep ?? 'Next step pin nahi hai'}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={() => void pick(null)}>
          Is hafte skip
        </Button>
        <Button variant="quiet" onClick={onClose}>
          Abhi nahi
        </Button>
      </div>
    </Modal>
  )
}
