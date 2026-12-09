import { useEffect, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { FolderSimple, PencilSimple, Plus, PushPin, Trash } from '@phosphor-icons/react'
import { db } from '../db/db'
import { addItem, completeItem, deleteProject, setNextStep } from '../db/actions'
import type { Item } from '../types'
import { Card, SectionLabel } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Modal } from '../components/ui/Modal'
import { TickButton } from '../components/ui/TickButton'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { ItemRow } from '../components/items/ItemRow'
import { LocalNote } from './HomePage'

function ProjectCard({ project, tasks, projects }: { project: Item; tasks: Item[]; projects: Item[] }) {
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
      <Card>
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div className="min-w-0">
            <SectionLabel>Project</SectionLabel>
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

  async function submit(event: FormEvent) {
    event.preventDefault()
    const clean = title.trim()
    if (!clean) return
    setSaving(true)
    await addItem('project', clean, { nextStep: step.trim() || null })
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
        projects.map((project) => (
          <ProjectCard
            key={project.id}
            project={project}
            projects={projects}
            tasks={tasks.filter((task) => task.projectId === project.id)}
          />
        ))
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
