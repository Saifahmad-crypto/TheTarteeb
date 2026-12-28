import { useEffect, useState, type FormEvent } from 'react'
import { EmptyState } from '../components/ui/EmptyState'
import { ListSkeleton } from '../components/ui/Skeleton'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { ArrowUpRight, CaretDown, Check, Pause, PencilSimple, Play, Plus, PushPin, Trash } from '@phosphor-icons/react'
import { db } from '../db/db'
import { addItem, deleteProject, getMeta, setNextStep, updateItem } from '../db/actions'
import { useCompleteItem } from '../features/subtasks/CompleteItemProvider'
import { SubtaskChecklist } from '../features/subtasks/SubtaskChecklist'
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
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { ParentNotes } from '../features/notes/ParentNotes'
import { deleteNotesOfParent, detachNotesOfParent, notesForParent } from '../db/notes'
import { ItemRow } from '../components/items/ItemRow'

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
  const { t } = useTranslation()
  const { requestComplete } = useCompleteItem()
  const [editing, setEditing] = useState(false)
  const [step, setStep] = useState(project.nextStep ?? '')
  const [saving, setSaving] = useState(false)
  const [adding, setAdding] = useState(false)
  const [newTask, setNewTask] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [notesChoice, setNotesChoice] = useState(false)
  const [attachedNotes, setAttachedNotes] = useState(0)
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

  async function removeProject(notesChoiceMade?: 'keep' | 'delete') {
    setDeleting(true)
    try {
      if (notesChoiceMade === 'keep') {
        await detachNotesOfParent('project', project.id)
      } else if (notesChoiceMade === 'delete') {
        await deleteNotesOfParent('project', project.id)
      }
      await deleteProject(project.id)
    } finally {
      setDeleting(false)
      setConfirmDelete(false)
      setNotesChoice(false)
    }
  }

  async function askDelete() {
    const attached = await notesForParent('project', project.id)
    if (attached.length > 0) {
      setAttachedNotes(attached.length)
      setNotesChoice(true)
    } else {
      setConfirmDelete(true)
    }
  }

  return (
    <>
      <Card className={cn(highlighted && 'rounded-lg border-accent/40')}>
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div className="min-w-0">
            {badge && (
              <span className="mb-1.5 inline-flex rounded-xs bg-accent-soft px-1.5 py-0.5 label-text font-semibold uppercase tracking-label text-accent-text">
                {badge}
              </span>
            )}
            <h2 className="selectable font-display text-[1.1875rem] leading-tight">{project.title}</h2>
            {tasks.length > 0 && (
              <p className="mt-1 label-text text-muted">
                {t('projects.openTasks', { count: tasks.length })}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => void requestComplete(project)}
              title={t('projects.completeAria')}
              className="inline-flex h-9 items-center gap-1 rounded-full border border-line px-2.5 label-text text-muted transition-colors hover:border-accent/50 hover:text-accent-text active:translate-y-px focus-ring"
            >
              <Check size={13} weight="bold" />
              <span>{t('projects.complete')}</span>
            </button>
            <button
              type="button"
              onClick={() => void askDelete()}
              aria-label={t('projects.deleteAria')}
              title={t('projects.deleteAria')}
              className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-danger active:translate-y-px focus-ring"
            >
              <Trash size={16} />
            </button>
          </div>
        </div>

        <div className="mt-3 border-t border-line px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 label-text uppercase tracking-label text-accent-text/80">
              <PushPin size={12} weight="fill" /> {t('projects.nextStep')}
            </span>
            {!editing && (
              <button
                type="button"
                onClick={() => {
                  setStep(project.nextStep ?? '')
                  setEditing(true)
                }}
                className="inline-flex items-center gap-1 label-text text-muted transition-colors hover:text-ink focus-ring"
              >
                <PencilSimple size={12} />
                {project.nextStep ? t('projects.edit') : t('projects.pin')}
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
                placeholder={t('projects.nextStepPlaceholder')}
                autoFocus
                maxLength={200}
                className="h-10"
              />
              <Button size="sm" onClick={() => void saveStep()} disabled={saving}>
                {t('projects.save')}
              </Button>
            </div>
          ) : project.nextStep ? (
              <p className="selectable mt-2 border-l-2 border-accent pl-3 text-sm leading-snug text-ink">{project.nextStep}</p>
          ) : null}
          <SubtaskChecklist itemId={project.id} />
        </div>

        <ul className="divide-y divide-line border-t border-line">
          {tasks.map((task) => (
            <ItemRow key={task.id} item={task} projects={projects} context="project" />
          ))}
          {tasks.length === 0 && !adding && (
            <li className="px-4 py-3 text-xs text-muted">{t('projects.startTask')}</li>
          )}
        </ul>

        {adding ? (
          <form onSubmit={addTask} className="flex items-center gap-2 border-t border-line px-4 py-3">
            <Input
              value={newTask}
              onChange={(event) => setNewTask(event.target.value)}
              placeholder={t('projects.taskPlaceholder')}
              autoFocus
              maxLength={200}
              className="h-10"
            />
            <button
              type="submit"
              disabled={!newTask.trim()}
              className="h-10 shrink-0 rounded-xs border border-accent bg-accent px-3 label-text font-medium text-on-accent transition-colors duration-fast ease-out hover:bg-accent-hover active:translate-y-px active:bg-accent-pressed focus-ring disabled:cursor-not-allowed disabled:opacity-[var(--button-disabled-opacity)]"
            >
              {t('projects.add')}
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex w-full items-center gap-2 border-t border-line px-4 py-3 text-xs text-muted transition-colors hover:text-accent-text focus-ring"
          >
            <Plus size={14} /> {t('projects.addTask')}
          </button>
        )}

        <ParentNotes parentType="project" parentId={project.id} />
      </Card>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void removeProject()}
        title={t('projects.confirmDeleteTitle')}
        body={<>{t('projects.confirmDeleteBody', { title: project.title })}</>}
        confirmLabel={t('projects.confirmDelete')}
        tone="danger"
        busy={deleting}
      />

      <Modal open={notesChoice} onClose={() => setNotesChoice(false)} title={t('notes.cascadeTitle')}>
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-muted">
            {t('notes.cascadeBody', { count: attachedNotes })}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setNotesChoice(false)} disabled={deleting}>
              {t('common.no')}
            </Button>
            <Button variant="ghost" onClick={() => void removeProject('keep')} disabled={deleting}>
              {t('notes.keepNotes')}
            </Button>
            <Button variant="danger" onClick={() => void removeProject('delete')} disabled={deleting}>
              {t('notes.deleteNotesToo')}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}

const PROJECT_DECK_TILES = [
  'pastel-tile-blush',
  'pastel-tile-blue',
  'pastel-tile-yellow',
  'pastel-tile-emerald',
  'pastel-tile-pink',
  'pastel-tile-mint'
] as const

export function ProjectsPage() {
  const { t } = useTranslation()
  const [addOpen, setAddOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [step, setStep] = useState('')
  const [saving, setSaving] = useState(false)
  const { settings } = useSettings()

  const projectsQuery = useLiveQuery(async () => {
    const rows = await db.items.toArray()
    return rows
      .filter((item) => item.kind === 'project' && !item.done)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, [])
  const projects = projectsQuery ?? []

  const projectTasks = useLiveQuery(async () => {
    const rows = await db.items.toArray()
    return rows
      .filter((item) => item.projectId != null && item.kind !== 'project' && item.kind !== 'habit')
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  }, []) ?? []

  const tasks = projectTasks.filter((item) => !item.done)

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
        <SectionLabel>{t('projects.section')}</SectionLabel>
        <Button size="sm" onClick={() => setAddOpen(true)}>
          <Plus size={14} weight="bold" /> {t('projects.new')}
        </Button>
      </div>

      {projectsQuery === undefined ? (
        <Card>
          <ListSkeleton rows={3} />
        </Card>
      ) : projects.length === 0 ? (
        <Card>
          <EmptyState kind="projects" />
        </Card>
      ) : (
        <>
          {activeProjects.length > 0 && (
            <section aria-label={t('projects.deck.aria')} className="overflow-hidden rounded-lg">
              {activeProjects.map((project, index) => {
                const openCount = tasks.filter((task) => task.projectId === project.id).length
                const completedCount = projectTasks.filter(
                  (task) => task.projectId === project.id && task.done
                ).length
                const totalCount = openCount + completedCount
                const isLast = index === activeProjects.length - 1
                return (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => {
                      const target = document.getElementById(`project-card-${project.id}`)
                      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    }}
                    className={cn(
                      'relative flex w-full flex-col justify-between gap-3 px-5 pt-5 text-left transition-transform hover:-translate-y-0.5 focus-ring',
                      PROJECT_DECK_TILES[index % PROJECT_DECK_TILES.length],
                      index === 0 ? 'rounded-t-lg' : '-mt-5 rounded-t-lg',
                      isLast ? 'rounded-b-lg pb-5' : 'pb-10'
                    )}
                  >
                    <div className="flex w-full items-start justify-between gap-3">
                      <span className="selectable min-w-0 truncate font-display text-[1.1875rem] font-semibold leading-tight">
                        {project.title}
                      </span>
                      <span className="tile-pill shrink-0 rounded-full px-3 py-1 label-text font-medium tabular-nums">
                        {t('projects.deck.completed', { count: completedCount })}
                      </span>
                    </div>
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-sm font-medium opacity-85 tabular-nums">
                        {t('projects.deck.tasks', { count: totalCount })}
                      </span>
                      <ArrowUpRight size={18} weight="bold" className="shrink-0 opacity-85" aria-hidden="true" />
                    </div>
                  </button>
                )
              })}
            </section>
          )}

          {activeProjects.map((project) => (
            <div key={project.id} id={`project-card-${project.id}`} className="scroll-mt-4">
              <ProjectCard
                project={project}
                projects={projects}
                highlighted={project.id === focusId}
                badge={project.id === focusId ? t('projects.badge') : undefined}
                tasks={tasks.filter((task) => task.projectId === project.id)}
              />
            </div>
          ))}

          {activeProjects.length === 0 && (
            <p className="px-1 label-text text-muted">{t('projects.pausedEmpty')}</p>
          )}

          {pausedProjects.length > 0 && (
            <details className="group rounded-lg border border-line/60 bg-surface">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 focus-ring">
                <span className="inline-flex items-center gap-2 label-text font-semibold uppercase tracking-label text-muted">
                  <Pause size={12} /> {t('projects.paused', { count: pausedProjects.length })}
                </span>
                <CaretDown size={14} className="text-muted transition-transform group-open:rotate-180" />
              </summary>
              <ul className="divide-y divide-line border-t border-line">
                {pausedProjects.map((project) => (
                  <li key={project.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="selectable truncate label-text text-ink">{project.title}</p>
                      <p className="selectable mt-0.5 truncate label-text text-muted">
                        {project.nextStep ?? t('projects.nextStepMissing')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void updateItem(project.id, { paused: false })}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xs border border-line px-2.5 label-text text-muted transition-colors hover:border-accent/40 hover:text-accent-text focus-ring"
                    >
                      <Play size={11} /> {t('projects.unpause')}
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={t('projects.addTitle')}
        subtitle={t('projects.addSubtitle')}
      >
        <form onSubmit={submit} className="space-y-5">
          <label className="block">
            <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('projects.name')}</span>
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={t('projects.namePlaceholder')}
              autoFocus
              maxLength={200}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('projects.nextStepOptional')}</span>
            <Input
              value={step}
              onChange={(event) => setStep(event.target.value)}
              placeholder={t('projects.nextStepPlaceholder2')}
              maxLength={200}
            />
          </label>
          <Button type="submit" className="w-full" disabled={!title.trim() || saving}>
            {saving ? t('projects.creating') : t('projects.create')}
          </Button>
        </form>
      </Modal>
    </div>
  )
}
