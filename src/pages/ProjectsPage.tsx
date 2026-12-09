import { useEffect, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CaretDown, FolderSimple, Pause, PencilSimple, Play, Plus, PushPin, Trash } from '@phosphor-icons/react'
import { db } from '../db/db'
import { addItem, completeItem, deleteProject, getMeta, setNextStep, updateItem } from '../db/actions'
import type { Item } from '../types'
import { useSettings } from '../hooks/useSettings'
import { startOfWeek } from '../lib/stats'
import { todayKey } from '../lib/dates'
import { parseWeeklyFocus } from '../lib/weeklyFocus'
import { cn } from '../lib/cn'
import { Card, SectionLabel } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Modal } from '../components/ui/Modal'
import { TickButton } from '../components/ui/TickButton'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { ItemRow } from '../components/items/ItemRow'
import { LocalNote } from './HomePage'

function ProjectCard({
  project,
  tasks,
  projects,
  highlighted = false,
  badge
}: {
  project: Item
  tasks: Item[]
  projects: Item[]
  highlighted?: boolean
  badge?: string
}) {
  const [editing, setEditing] = useState(false)
  const [step, setStep] = useState(project.nextStep ?? '')
  const [saving, setSaving] = useState(false)
  const [adding, setAdding] = useState(false)
  const [newTask, setNewTask] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!editing) setStep(project.nextStep ?? '')
  }, [project.nextStep, editing])

  async function saveStep() {
    setSaving(true)
    await setNextStep(project.id, step)
    setSaving(false)
    setEditing(false)
  }

  async function addTask(event: FormEvent) {
    event.preventDefault()
    const clean = newTask.trim()
    if (!clean) return
    await addItem('task', clean, { projectId: project.id })
    setNewTask('')
    setAdding(false)
  }

  async function removeProject() {
    setDeleting(true)
    await deleteProject(project.id)
    setDeleting(false)
    setConfirmDelete(false)
  }

  return (
    <>
      <Card className={cn(highlighted && 'rounded-[6px] border-accent/40')}>
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <SectionLabel>Project</SectionLabel>
              {badge && (
                <span className="rounded-[1px] bg-accent-soft px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-accent">
                  {badge}
                </span>
              )}
            </div>
            <h2 className="mt-1.5 font-display text-[19px] leading-tight">{project.title}</h2>
            <p className="mt-1 text-[11px] text-muted">
              {tasks.length === 0 ? 'Koi open task nahi' : `${tasks.length} open task`}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <TickButton done={false} label="Project complete karo" onToggle={() => void completeItem(project)} />
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label="Project delete karo"
              title="Project delete karo"
              className="grid h-8 w-8 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-danger focus-ring"
            >
              <Trash size={16} />
            </button>
          </div>
        </div>

        <div className="mt-3 border-t border-line px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-accent/80">
              <PushPin size={12} weight="fill" /> Next step
            </span>
            {!editing && (
              <button
                type="button"
                onClick={() => {
                  setStep(project.nextStep ?? '')
                  setEditing(true)
                }}
                className="inline-flex items-center gap-1 text-[11px] text-muted transition-colors hover:text-ink focus-ring"
              >
                <PencilSimple size={12} />
                {project.nextStep ? 'Badlo' : 'Pin karo'}
              </button>
            )}
          </div>

          {editing ? (
            <div className="mt-2 flex items-center gap-2">
              <Input
                value={step}
                onChange={(event) => setStep(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void saveStep()
                  if (event.key === 'Escape') setEditing(false)
                }}
                placeholder="Agla chhota kadam…"
                autoFocus
                maxLength={200}
                className="h-10"
              />
              <Button size="sm" onClick={() => void saveStep()} disabled={saving}>
                Save
              </Button>
            </div>
          ) : project.nextStep ? (
            <p className="mt-2 border-l-2 border-accent pl-3 text-[14px] leading-snug text-ink">{project.nextStep}</p>
          ) : (
            <p className="mt-2 text-[12px] text-muted">Abhi koi next step nahi. Ek chhota kadam pin karo.</p>
          )}
        </div>

        <ul className="divide-y divide-line border-t border-line">
          {tasks.map((task) => (
            <ItemRow key={task.id} item={task} projects={projects} context="project" />
          ))}
          {tasks.length === 0 && !adding && (
            <li className="px-4 py-3 text-[12px] text-muted">Task add karke is project ko aage badhao.</li>
          )}
        </ul>

        {adding ? (
          <form onSubmit={addTask} className="flex items-center gap-2 border-t border-line px-4 py-3">
            <Input
              value={newTask}
              onChange={(event) => setNewTask(event.target.value)}
              placeholder="Task ka naam…"
              autoFocus
              maxLength={200}
              className="h-10"
            />
            <button
              type="submit"
              disabled={!newTask.trim()}
              className="h-10 shrink-0 rounded-[2px] border border-accent bg-accent px-3 text-[13px] font-medium text-white focus-ring disabled:opacity-40"
            >
              Add
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex w-full items-center gap-2 border-t border-line px-4 py-3 text-[12px] text-muted transition-colors hover:text-accent focus-ring"
          >
            <Plus size={14} /> Task add karo
          </button>
        )}
      </Card>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void removeProject()}
        title="Project delete karein?"
        body={
          <>
            “{project.title}” chala jayega. Iske open tasks delete nahi honge — sirf project se nikal kar Inbox me
            aa jayenge.
          </>
        }
        confirmLabel="Haan, delete"
        tone="danger"
        busy={deleting}
      />
    </>
  )
}

export function ProjectsPage() {
  const [addOpen, setAddOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [step, setStep] = useState('')
  const [saving, setSaving] = useState(false)
  const { settings } = useSettings()

  const projects = useLiveQuery(async () => {
    const rows = await db.items.toArray()
    return rows
      .filter((item) => item.kind === 'project' && !item.done)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, []) ?? []

  const tasks = useLiveQuery(async () => {
    const rows = await db.items.toArray()
    return rows
      .filter((item) => item.projectId != null && !item.done && item.kind !== 'project' && item.kind !== 'habit')
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  }, []) ?? []

  const focusRaw = useLiveQuery(() => getMeta('weeklyFocus'), [])
  const weekStart = startOfWeek(todayKey(), settings.weekStartsOn)
  const focus = parseWeeklyFocus(focusRaw)
  const focusId = focus?.weekStart === weekStart ? focus.projectId : null
  const activeProjects = projects.filter((project) => project.id === focusId || !project.paused)
  const pausedProjects = projects.filter((project) => project.id !== focusId && project.paused)

  async function submit(event: FormEvent) {
    event.preventDefault()
    const clean = title.trim()
    if (!clean) return
    setSaving(true)
    await addItem('project', clean, { nextStep: step.trim() || null, paused: focusId != null })
    setTitle('')
    setStep('')
    setSaving(false)
    setAddOpen(false)
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <SectionLabel>Projects</SectionLabel>
        <Button size="sm" onClick={() => setAddOpen(true)}>
          <Plus size={14} weight="bold" /> Naya project
        </Button>
      </div>

      {projects.length === 0 ? (
        <Card>
          <div className="px-4 py-10 text-center">
            <FolderSimple size={24} className="mx-auto text-line" />
            <p className="mt-2 text-sm text-muted">Abhi koi project nahi.</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Har project ka ek hi pinned next step. Bas wahi karo.
            </p>
            <Button size="sm" className="mt-4" onClick={() => setAddOpen(true)}>
              <Plus size={14} /> Pehla project banao
            </Button>
          </div>
        </Card>
      ) : (
        <>
          {activeProjects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              projects={projects}
              highlighted={project.id === focusId}
              badge={project.id === focusId ? 'Is hafte ka focus' : undefined}
              tasks={tasks.filter((task) => task.projectId === project.id)}
            />
          ))}

          {activeProjects.length === 0 && (
            <p className="px-1 text-[11px] text-muted">Saare projects paused hain. Neeche se unpause karo.</p>
          )}

          {pausedProjects.length > 0 && (
            <details className="group rounded-[3px] border border-line bg-surface">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 focus-ring">
                <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
                  <Pause size={12} /> Paused ({pausedProjects.length})
                </span>
                <CaretDown size={14} className="text-muted transition-transform group-open:rotate-180" />
              </summary>
              <ul className="divide-y divide-line border-t border-line">
                {pausedProjects.map((project) => (
                  <li key={project.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] text-ink">{project.title}</p>
                      <p className="mt-0.5 truncate text-[11px] text-muted">
                        {project.nextStep ?? 'Next step pin nahi hai'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void updateItem(project.id, { paused: false })}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-[2px] border border-line px-2.5 text-[11px] text-muted transition-colors hover:border-accent/40 hover:text-accent focus-ring"
                    >
                      <Play size={11} /> Unpause
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}

      <LocalNote />

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Naya project"
        subtitle="Ek project, ek pinned next step."
      >
        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted">Project ka naam</span>
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Jaise: Final year project"
              autoFocus
              maxLength={200}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted">Next step (optional)</span>
            <Input
              value={step}
              onChange={(event) => setStep(event.target.value)}
              placeholder="Sabse chhota agla kadam…"
              maxLength={200}
            />
          </label>
          <Button type="submit" className="w-full" disabled={!title.trim() || saving}>
            {saving ? 'Ban raha hai…' : 'Project banao'}
          </Button>
        </form>
      </Modal>
    </div>
  )
}
