import { useMemo, useState } from 'react'
import { storageKey } from '../lib/demo'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import {
  Archive,
  ArrowDown,
  ArrowUp,
  CaretDown,
  CaretRight,
  Check,
  Flag,
  LinkSimple,
  Notebook,
  PencilSimple,
  Play,
  Plus,
  Trash
} from '@phosphor-icons/react'
import { db } from '../db/db'
import { addItem } from '../db/actions'
import {
  addChecklistRow,
  addPracticeLog,
  archiveCourse,
  bulkCreate,
  createCourse,
  createGrade,
  createItem,
  createModule,
  deleteCourseCascade,
  deleteGuitarItemWithUndo,
  moveItem,
  moveModule,
  removeChecklistRow,
  renameModule,
  setCurrentItem,
  setCurrentItemWithCatchUp,
  setItemStatus,
  setModuleDone,
  setModuleNote,
  snapshotGuitarItem,
  toggleChecklistRow,
  updateCourse,
  updateGuitarItem
} from '../db/guitar'
import {
  catchUpIds,
  flattenCourseItems,
  metricHistory,
  metricLabels,
  minutesByWeek,
  minutesForItem,
  moduleDisplayStatus,
  moduleReadyToComplete,
  nextStatus,
  parseBulkPaste,
  practiceDaysLast28,
  progressOf,
  validGuitarUrl
} from '../lib/guitar'
import { pushUndo } from '../lib/undoService'
import { todayKey } from '../lib/dates'
import { useSettings } from '../hooks/useSettings'
import type { GuitarItem, GuitarItemStatus, GuitarItemType, Page } from '../types'
import { Button } from '../components/ui/Button'
import { Card, SectionLabel } from '../components/ui/Card'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { EmptyState } from '../components/ui/EmptyState'
import { Input } from '../components/ui/Input'
import { Modal } from '../components/ui/Modal'
import { ParentNotes } from '../features/notes/ParentNotes'


const TYPE_LABELS: Record<GuitarItemType, string> = {
  lesson: 'guitar.typeLesson',
  practice: 'guitar.typePractice',
  song: 'guitar.typeSong',
  exercise: 'guitar.typeExercise',
  other: 'guitar.typeOther'
}

const STATUS_LABELS: Record<GuitarItemStatus, string> = {
  notStarted: 'guitar.statusNotStarted',
  watched: 'guitar.statusWatched',
  practising: 'guitar.statusPractising',
  comfortable: 'guitar.statusComfortable'
}

const MODULE_STATUS_LABELS: Record<'notStarted' | 'inProgress' | 'done', string> = {
  notStarted: 'guitar.moduleNotStarted',
  inProgress: 'guitar.moduleInProgress',
  done: 'guitar.moduleDone'
}

const ITEM_TYPES: GuitarItemType[] = ['lesson', 'practice', 'song', 'exercise', 'other']
const STATUSES: GuitarItemStatus[] = ['notStarted', 'watched', 'practising', 'comfortable']
const PAGE_ITEMS = 200

function ProgressBar({ percent, label }: { percent: number; label: string }) {
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-line"
      role="progressbar"
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
    </div>
  )
}

export function GuitarPage({
  onNavigate,
  initialCourseId
}: {
  onNavigate: (page: Page, options?: { category?: string }) => void
  initialCourseId: number | null
}) {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const today = todayKey()
  const courses = useLiveQuery(() => db.guitarCourses.toArray(), []) ?? []
  const grades = useLiveQuery(() => db.guitarGrades.toArray(), []) ?? []
  const modules = useLiveQuery(() => db.guitarModules.toArray(), []) ?? []
  const items = useLiveQuery(() => db.guitarItems.toArray(), []) ?? []
  const logs = useLiveQuery(() => db.practiceLogs.toArray(), []) ?? []
  const sessions = useLiveQuery(() => db.sessions.toArray(), []) ?? []

  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(initialCourseId)
  const [createOpen, setCreateOpen] = useState(false)
  const [collapsedGrades, setCollapsedGrades] = useState<Set<number>>(new Set())
  const [collapsedModules, setCollapsedModules] = useState<Set<number>>(new Set())
  const [visibleItemCount, setVisibleItemCount] = useState(PAGE_ITEMS)
  const [sheetItemId, setSheetItemId] = useState<number | null>(null)
  const [catchUpPrompt, setCatchUpPrompt] = useState<{ courseId: number; itemId: number; ids: number[] } | null>(null)
  const [confirmDeleteCourse, setConfirmDeleteCourse] = useState(false)
  const [confirmDeleteModule, setConfirmDeleteModule] = useState<number | null>(null)
  const [confirmDoneAnyway, setConfirmDoneAnyway] = useState<number | null>(null)

  const course = courses.find((c) => c.id === selectedCourseId) ?? null
  const courseGrades = grades.filter((g) => g.courseId === course?.id).sort((a, b) => a.order - b.order)
  const courseModules = modules.filter((m) => m.courseId === course?.id)
  const courseItems = items.filter((i) => i.courseId === course?.id)
  const flat = useMemo(
    () => flattenCourseItems(courseGrades, courseModules, courseItems),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [course?.id, grades, modules, items]
  )
  const visibleIds = useMemo(() => new Set(flat.slice(0, visibleItemCount).map((i) => i.id!)), [flat, visibleItemCount])
  const currentItem = course?.currentItemId != null ? items.find((i) => i.id === course.currentItemId) ?? null : null
  const sheetItem = sheetItemId != null ? items.find((i) => i.id === sheetItemId) ?? null : null

  async function advanceStatus(item: GuitarItem) {
    const snapshot = await snapshotGuitarItem(item.id!)
    await setItemStatus(item.id!, nextStatus(item.status))
    if (snapshot) pushUndo(snapshot)
  }

  async function markHere(item: GuitarItem) {
    if (!course) return
    const ids = catchUpIds(flat, item.id!)
    if (ids.length > 0) {
      setCatchUpPrompt({ courseId: course.id!, itemId: item.id!, ids })
    } else {
      await setCurrentItem(course.id!, item.id!)
    }
  }

  function practiseNow(itemId: number | null) {
    if (itemId != null) {
      try {
        window.localStorage.setItem(storageKey('tarteeb.lastGuitarItem'), String(itemId))
      } catch {
        // remembering is best-effort
      }
    }
    onNavigate('focus', { category: 'Guitar' })
  }

  if (!course) {
    const active = courses.filter((c) => !c.archived)
    const archived = courses.filter((c) => c.archived)
    return (
      <div className="space-y-5">
        <Card>
          <div className="flex items-start justify-between gap-3 px-4 pb-4 pt-4">
            <div className="min-w-0">
              <SectionLabel>{t('guitar.title')}</SectionLabel>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">{t('guitar.subtitle')}</p>
            </div>
            <Button size="sm" className="shrink-0" onClick={() => setCreateOpen(true)}>
              <Plus size={14} weight="bold" /> {t('guitar.newCourse')}
            </Button>
          </div>
        </Card>

        {active.length === 0 && archived.length === 0 ? (
          <Card>
            <EmptyState kind="notes" onAction={() => setCreateOpen(true)} />
          </Card>
        ) : (
          <>
            <ul className="space-y-3">
              {active.map((c) => {
                const cItems = items.filter((i) => i.courseId === c.id)
                const p = progressOf(cItems)
                return (
                  <li key={c.id}>
                    <Card>
                      <button
                        type="button"
                        onClick={() => setSelectedCourseId(c.id!)}
                        className="focus-ring block w-full px-4 py-3 text-left"
                      >
                        <span className="flex items-center justify-between gap-3">
                          <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{c.name}</span>
                          <span className="shrink-0 label-text tabular-nums text-muted">{p.percent}%</span>
                        </span>
                        {c.provider && <span className="mt-0.5 block truncate text-xs text-muted">{c.provider}</span>}
                        <span className="mt-2 block">
                          <ProgressBar percent={p.percent} label={t('guitar.overallProgress')} />
                        </span>
                      </button>
                    </Card>
                  </li>
                )
              })}
            </ul>
            {archived.length > 0 && (
              <Card>
                <div className="px-4 py-3">
                  <SectionLabel>{t('guitar.archivedSection')}</SectionLabel>
                  <ul className="mt-2 divide-y divide-line">
                    {archived.map((c) => (
                      <li key={c.id} className="flex min-h-[44px] items-center justify-between gap-3 py-1">
                        <span className="min-w-0 flex-1 truncate text-sm text-muted">{c.name}</span>
                        <Button variant="ghost" size="sm" onClick={() => void updateCourse(c.id!, { archived: false })}>
                          {t('guitar.unarchive')}
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              </Card>
            )}
          </>
        )}

        <CreateCourseDialog
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreated={(id) => {
            setCreateOpen(false)
            setSelectedCourseId(id)
          }}
        />
      </div>
    )
  }

  const overall = progressOf(courseItems)
  const totalMinutes =
    minutesForItemsAll(courseItems, sessions, logs)
  const weekMinutes = minutesByWeek(
    sessions.filter((s) => s.guitarItemId != null && courseItems.some((i) => i.id === s.guitarItemId)),
    logs.filter((l) => l.itemId == null || courseItems.some((i) => i.id === l.itemId)),
    today,
    settings.weekStartsOn,
    1
  )[0]?.minutes ?? 0
  const weekChart = minutesByWeek(
    sessions.filter((s) => s.guitarItemId != null && courseItems.some((i) => i.id === s.guitarItemId)),
    logs.filter((l) => l.itemId == null || courseItems.some((i) => i.id === l.itemId)),
    today,
    settings.weekStartsOn,
    8
  )
  const statusCounts = STATUSES.map((status) => ({
    status,
    count: courseItems.filter((i) => i.status === status).length
  }))
  const maxWeek = Math.max(1, ...weekChart.map((w) => w.minutes))
  const labels = metricLabels(logs.filter((l) => l.itemId == null || courseItems.some((i) => i.id === l.itemId)))
  const ungroupedModules = courseModules.filter((m) => m.gradeId == null)

  return (
    <div className="space-y-5">
      <Card>
        <div className="px-4 pb-4 pt-4">
          <SectionLabel>{t('guitar.title')}</SectionLabel>
          <h2 className="mt-1.5 font-display text-[1.375rem] leading-tight">{course.name}</h2>
          {course.provider && <p className="mt-1 text-xs text-muted">{course.provider}</p>}
          {course.url && validGuitarUrl(course.url) && (
            <a
              href={course.url}
              target="_blank"
              rel="noopener noreferrer"
              className="focus-ring mt-1 inline-flex min-h-[44px] items-center gap-1.5 label-text font-medium text-accent-text"
            >
              <LinkSimple size={13} /> {course.url.replace(/^https?:\/\//, '').slice(0, 60)}
            </a>
          )}
          <div className="mt-3">
            <ProgressBar percent={overall.percent} label={t('guitar.overallProgress')} />
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              {t('guitar.overallProgress')}: {overall.percent}% — {t('guitar.progressHelp')}
            </p>
            <ul className="mt-2 space-y-1 text-xs leading-relaxed text-muted">
              <li>{t('guitar.minutesThisWeek', { minutes: weekMinutes })}</li>
              <li>{t('guitar.minutesTotal', { minutes: totalMinutes })}</li>
              <li>
                {t('guitar.practiceDays28', {
                  days: practiceDaysLast28(
                    sessions.filter((s) => s.guitarItemId != null && courseItems.some((i) => i.id === s.guitarItemId)),
                    logs,
                    today
                  )
                })}
              </li>
            </ul>
            <div className="mt-3">
              <p className="label-text uppercase tracking-label text-label">{t('guitar.weekChart')}</p>
              <div className="mt-1.5 flex items-end gap-1" role="img" aria-label={t('guitar.weekChart')}>
                {weekChart.map((w) => (
                  <div key={w.weekStart} className="flex flex-1 flex-col items-center gap-1">
                    <div
                      className="w-full rounded-t-[2px] bg-accent/70"
                      style={{ height: `${Math.max(4, Math.round((w.minutes / maxWeek) * 56))}px` }}
                    />
                    <span className="label-text tabular-nums text-muted">{w.minutes}</span>
                  </div>
                ))}
              </div>
              <p className="mt-2 space-y-1 text-xs text-muted">
                {statusCounts.map((sc) => (
                  <span key={sc.status} className="mr-3 inline-block">
                    {t(STATUS_LABELS[sc.status])}: {sc.count}
                  </span>
                ))}
              </p>
            </div>
            {labels.length > 0 && (
              <div className="mt-3">
                <p className="label-text uppercase tracking-label text-label">{t('guitar.metricHistory')}</p>
                {labels.slice(0, 3).map((label) => (
                  <MetricChart key={label} label={label} logs={logs} />
                ))}
              </div>
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" onClick={() => setSelectedCourseId(null)}>
              {t('common.back')}
            </Button>
            {course.archived ? (
              <Button variant="ghost" size="sm" onClick={() => void updateCourse(course.id!, { archived: false })}>
                {t('guitar.unarchive')}
              </Button>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => void archiveCourse(course.id!)}>
                <Archive size={14} /> {t('guitar.archiveCourse')}
              </Button>
            )}
            <Button variant="danger" size="sm" onClick={() => setConfirmDeleteCourse(true)}>
              <Trash size={14} /> {t('guitar.deleteCourse')}
            </Button>
          </div>
        </div>
      </Card>

      <div className="sticky top-2 z-20">
        <Card className="border-accent/35 bg-accent-soft/60 shadow-paper">
          <div className="flex items-center gap-3 px-4 py-3">
            <Flag size={16} weight="fill" className="shrink-0 text-accent-text" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="label-text font-semibold uppercase tracking-label text-accent-text">{t('guitar.iAmHere')}</p>
              <p className="truncate text-sm text-ink">{currentItem ? currentItem.title : t('guitar.iAmHereEmpty')}</p>
            </div>
            {currentItem && (
              <span className="flex shrink-0 items-center gap-1.5">
                {currentItem.url && validGuitarUrl(currentItem.url) && (
                  <a
                    href={currentItem.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={t('guitar.openLesson')}
                    className="focus-ring grid h-11 w-11 place-items-center rounded-full border border-line bg-surface text-muted transition-colors hover:text-accent-text"
                  >
                    <LinkSimple size={16} />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => practiseNow(currentItem.id!)}
                  aria-label={t('guitar.practiseNow')}
                  className="focus-ring grid h-11 w-11 place-items-center rounded-full border border-accent bg-accent text-on-accent transition-colors hover:bg-accent-hover"
                >
                  <Play size={16} weight="fill" />
                </button>
              </span>
            )}
          </div>
        </Card>
      </div>

      {courseGrades.map((grade) => (
        <GradeSection
          key={grade.id}
          grade={grade}
          modules={courseModules.filter((m) => m.gradeId === grade.id)}
          items={courseItems}
          collapsed={collapsedGrades.has(grade.id!)}
          onToggle={() =>
            setCollapsedGrades((s) => {
              const next = new Set(s)
              if (next.has(grade.id!)) next.delete(grade.id!)
              else next.add(grade.id!)
              return next
            })
          }
          collapsedModules={collapsedModules}
          onToggleModule={(id) =>
            setCollapsedModules((s) => {
              const next = new Set(s)
              if (next.has(id)) next.delete(id)
              else next.add(id)
              return next
            })
          }
          visibleIds={visibleIds}
          currentItemId={course.currentItemId}
          onMarkHere={(item) => void markHere(item)}
          onOpenItem={(id) => setSheetItemId(id)}
          onAdvance={(item) => void advanceStatus(item)}
          onRequestDoneModule={(id) => setConfirmDoneAnyway(id)}
          onDeleteModule={(id) => setConfirmDeleteModule(id)}
          courseId={course.id!}
        />
      ))}

      {ungroupedModules.length > 0 && (
        <UngroupedModules
          modules={ungroupedModules}
          items={courseItems}
          collapsedModules={collapsedModules}
          onToggleModule={(id) =>
            setCollapsedModules((s) => {
              const next = new Set(s)
              if (next.has(id)) next.delete(id)
              else next.add(id)
              return next
            })
          }
          visibleIds={visibleIds}
          currentItemId={course.currentItemId}
          onMarkHere={(item) => void markHere(item)}
          onOpenItem={(id) => setSheetItemId(id)}
          onAdvance={(item) => void advanceStatus(item)}
          onRequestDoneModule={(id) => setConfirmDoneAnyway(id)}
          onDeleteModule={(id) => setConfirmDeleteModule(id)}
          courseId={course.id!}
        />
      )}

      <AddGradeRow
        courseId={course.id!}
        onCreated={async (gradeId) => {
          // A new grade starts with one module prompt via the module form below.
          void gradeId
        }}
      />
      <AddModuleRow courseId={course.id!} grades={courseGrades} />

      {visibleItemCount < flat.length && (
        <Button variant="ghost" className="w-full" onClick={() => setVisibleItemCount((c) => c + PAGE_ITEMS)}>
          {t('common.showMore', { count: flat.length - visibleItemCount })}
        </Button>
      )}

      {sheetItem && (
        <ItemSheet
          item={sheetItem}
          moduleTitle={courseModules.find((m) => m.id === sheetItem.moduleId)?.title ?? ''}
          onClose={() => setSheetItemId(null)}
          onPractise={() => {
            setSheetItemId(null)
            practiseNow(sheetItem.id!)
          }}
          onOpenMetronome={(bpm) => {
            if (bpm != null) {
              void updateSettings({
                refresh: { ...settings.refresh, metronome: { ...settings.refresh.metronome, bpm } }
              })
            }
            setSheetItemId(null)
            onNavigate('refresh', { category: 'metronome' })
          }}
        />
      )}

      <ConfirmDialog
        open={confirmDeleteCourse}
        onClose={() => setConfirmDeleteCourse(false)}
        onConfirm={() => {
          void deleteCourseCascade(course.id!).then(() => {
            setConfirmDeleteCourse(false)
            setSelectedCourseId(null)
          })
        }}
        title={t('guitar.deleteConfirmTitle')}
        body={t('guitar.deleteConfirmBody', { name: course.name })}
        confirmLabel={t('guitar.deleteCourse')}
        tone="danger"
      />

      <ConfirmDialog
        open={confirmDoneAnyway !== null}
        onClose={() => setConfirmDoneAnyway(null)}
        onConfirm={() => {
          if (confirmDoneAnyway != null) void setModuleDone(confirmDoneAnyway, true)
          setConfirmDoneAnyway(null)
        }}
        title={t('guitar.markDoneAnywayTitle')}
        body={t('guitar.markDoneAnywayBody')}
        confirmLabel={t('guitar.markDoneAnyway')}
      />

      <ConfirmDialog
        open={confirmDeleteModule !== null}
        onClose={() => setConfirmDeleteModule(null)}
        onConfirm={() => {
          if (confirmDeleteModule != null) void deleteModuleWithUndo(confirmDeleteModule)
          setConfirmDeleteModule(null)
        }}
        title={t('guitar.deleteItemTitle')}
        body={t('guitar.deleteItemBody', {
          title: courseModules.find((m) => m.id === confirmDeleteModule)?.title ?? ''
        })}
        confirmLabel={t('guitar.deleteItemTitle')}
        tone="danger"
      />

      <Modal
        open={catchUpPrompt !== null}
        onClose={() => setCatchUpPrompt(null)}
        title={t('guitar.catchUpTitle')}
      >
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-muted">
            {t('guitar.catchUpBody', { count: catchUpPrompt?.ids.length ?? 0 })}
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => {
              if (catchUpPrompt) void setCurrentItem(catchUpPrompt.courseId, catchUpPrompt.itemId)
              setCatchUpPrompt(null)
            }}>
              {t('guitar.noSkip')}
            </Button>
            <Button onClick={() => {
              if (catchUpPrompt) {
                void setCurrentItemWithCatchUp(catchUpPrompt.courseId, catchUpPrompt.itemId, catchUpPrompt.ids)
              }
              setCatchUpPrompt(null)
            }}>
              {t('guitar.yesMark')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

function minutesForItemsAll(
  items: GuitarItem[],
  sessions: Parameters<typeof minutesForItem>[1],
  logs: Parameters<typeof minutesForItem>[2]
): number {
  const ids = new Set(items.map((i) => i.id!))
  let total = 0
  for (const s of sessions) {
    if (s.type === 'focus' && s.completed && s.guitarItemId != null && ids.has(s.guitarItemId)) {
      total += Math.max(0, s.durationMinutes)
    }
  }
  for (const l of logs) {
    if (l.itemId != null && ids.has(l.itemId)) total += Math.max(0, l.minutes)
    else if (l.itemId == null && l.moduleId != null) total += Math.max(0, l.minutes)
  }
  return total
}

async function deleteModuleWithUndo(moduleId: number): Promise<void> {
  const mod = await db.guitarModules.get(moduleId)
  if (!mod) return
  const its = await db.guitarItems.where('moduleId').equals(moduleId).toArray()
  const snapshot: import('../lib/undoService').UndoSnapshot = {
    label: mod.title,
    items: [],
    subtasks: [],
    createdIds: [],
    guitarItems: its,
    guitarItemCreatedIds: []
  }
  await db.transaction('rw', db.guitarModules, db.guitarItems, db.practiceLogs, async () => {
    for (const item of its) await db.practiceLogs.where('itemId').equals(item.id!).delete()
    await db.practiceLogs.where('moduleId').equals(moduleId).delete()
    await db.guitarItems.where('moduleId').equals(moduleId).delete()
    await db.guitarModules.delete(moduleId)
  })
  pushUndo(snapshot)
}

function MetricChart({ label, logs }: { label: string; logs: Parameters<typeof metricHistory>[0] }) {
  const { t } = useTranslation()
  const points = metricHistory(logs, label)
  const max = Math.max(1, ...points.map((p) => p.value))
  return (
    <div className="mt-2">
      <p className="label-text text-muted">
        {label}
        {points[0]?.unit ? ` (${points[0].unit})` : ''}
      </p>
      <svg viewBox="0 0 200 48" className="mt-1 h-12 w-full" role="img" aria-label={`${t('guitar.metricHistory')}: ${label}`}>
        <polyline
          fill="none"
          stroke="rgb(var(--accent))"
          strokeWidth={2}
          points={points
            .map((p, i) => `${points.length === 1 ? 100 : (i / (points.length - 1)) * 196 + 2},${44 - (p.value / max) * 40}`)
            .join(' ')}
        />
      </svg>
      <p className="label-text tabular-nums text-muted">
        {points.map((p) => `${p.date.slice(5)}: ${p.value}`).join(' · ')}
      </p>
    </div>
  )
}

function GradeSection(props: {
  grade: import('../types').GuitarGrade
  modules: import('../types').GuitarModule[]
  items: GuitarItem[]
  collapsed: boolean
  onToggle: () => void
  collapsedModules: Set<number>
  onToggleModule: (id: number) => void
  visibleIds: Set<number>
  currentItemId: number | null
  onMarkHere: (item: GuitarItem) => void
  onOpenItem: (id: number) => void
  onAdvance: (item: GuitarItem) => void
  onRequestDoneModule: (id: number) => void
  onDeleteModule: (id: number) => void
  courseId: number
}) {
  const gradeItems = props.items.filter((i) => i.gradeId === props.grade.id)
  const p = progressOf(gradeItems)
  return (
    <Card>
      <div className="px-4 pb-3 pt-4">
        <button
          type="button"
          onClick={props.onToggle}
          aria-expanded={!props.collapsed}
          className="focus-ring flex min-h-[44px] w-full items-center justify-between gap-3 text-left"
        >
          <span className="min-w-0 flex-1 truncate font-display text-[1.0625rem] leading-tight text-ink">
            {props.grade.title}
          </span>
          <span className="label-text tabular-nums text-muted">{p.percent}%</span>
          {props.collapsed ? <CaretRight size={16} /> : <CaretDown size={16} />}
        </button>
        <div className="mt-2">
          <ProgressBar percent={p.percent} label={props.grade.title} />
        </div>
      </div>
      {!props.collapsed && (
        <div className="space-y-3 px-4 pb-4">
          <ModuleList {...props} modules={props.modules} />
          <AddModuleRow courseId={props.courseId} grades={[props.grade]} fixedGradeId={props.grade.id!} />
        </div>
      )}
    </Card>
  )
}

function UngroupedModules(props: {
  modules: import('../types').GuitarModule[]
  items: GuitarItem[]
  collapsedModules: Set<number>
  onToggleModule: (id: number) => void
  visibleIds: Set<number>
  currentItemId: number | null
  onMarkHere: (item: GuitarItem) => void
  onOpenItem: (id: number) => void
  onAdvance: (item: GuitarItem) => void
  onRequestDoneModule: (id: number) => void
  onDeleteModule: (id: number) => void
  courseId: number
}) {
  const { t } = useTranslation()
  return (
    <Card>
      <div className="px-4 pb-4 pt-4">
        <SectionLabel>{t('guitar.newModule')}</SectionLabel>
        <div className="mt-3 space-y-3">
          <ModuleList {...props} />
        </div>
      </div>
    </Card>
  )
}

type ModuleListProps = {
  modules: import('../types').GuitarModule[]
  items: GuitarItem[]
  collapsedModules: Set<number>
  onToggleModule: (id: number) => void
  visibleIds: Set<number>
  currentItemId: number | null
  onMarkHere: (item: GuitarItem) => void
  onOpenItem: (id: number) => void
  onAdvance: (item: GuitarItem) => void
  onRequestDoneModule: (id: number) => void
  onDeleteModule: (id: number) => void
  courseId: number
}

function ModuleList(props: ModuleListProps) {
  const sorted = [...props.modules].sort((a, b) => a.order - b.order)
  return (
    <div className="space-y-3">
      {sorted.map((mod) => (
        <ModuleBlock key={mod.id} module={mod} {...props} />
      ))}
    </div>
  )
}

function ModuleBlock(
  props: ModuleListProps & { module: import('../types').GuitarModule }
) {
  const { t } = useTranslation()
  const mod = props.module
  const mine = props.items
    .filter((i) => i.moduleId === mod.id)
    .sort((a, b) => a.order - b.order)
  const p = progressOf(mine)
  const status = moduleDisplayStatus(mod, mine)
  const collapsed = props.collapsedModules.has(mod.id!)
  const [rename, setRename] = useState<string | null>(null)
  const [newRow, setNewRow] = useState('')
  const [newItemTitle, setNewItemTitle] = useState('')
  const [newItemType, setNewItemType] = useState<GuitarItemType>('lesson')

  return (
    <div className="rounded-[6px] border border-line">
      <div className="flex items-center gap-1 px-3 py-2">
        <button
          type="button"
          onClick={() => props.onToggleModule(mod.id!)}
          aria-expanded={!collapsed}
          className="focus-ring flex min-h-[44px] min-w-0 flex-1 items-center gap-2 text-left"
        >
          {collapsed ? <CaretRight size={15} className="shrink-0" /> : <CaretDown size={15} className="shrink-0" />}
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{mod.title}</span>
        </button>
        <span className="shrink-0 rounded-full border border-line bg-surface-2 px-2 py-0.5 label-text text-muted">
          {t(MODULE_STATUS_LABELS[status])}
        </span>
        <span className="shrink-0 label-text tabular-nums text-muted">{p.percent}%</span>
        <button
          type="button"
          aria-label={t('guitar.rename')}
          onClick={() => setRename(mod.title)}
          className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:text-accent-text"
        >
          <PencilSimple size={14} />
        </button>
        <button
          type="button"
          aria-label={t('notes.delete')}
          onClick={() => props.onDeleteModule(mod.id!)}
          className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:text-danger"
        >
          <Trash size={14} />
        </button>
        <button
          type="button"
          aria-label={t('guitar.moveUp')}
          onClick={() => void moveModule(mod.id!, -1)}
          className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:text-ink"
        >
          <ArrowUp size={14} />
        </button>
        <button
          type="button"
          aria-label={t('guitar.moveDown')}
          onClick={() => void moveModule(mod.id!, 1)}
          className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:text-ink"
        >
          <ArrowDown size={14} />
        </button>
      </div>
      {rename !== null && (
        <form
          className="flex items-center gap-2 px-3 pb-2"
          onSubmit={(event) => {
            event.preventDefault()
            void renameModule(mod.id!, rename).then(() => setRename(null))
          }}
        >
          <Input value={rename} onChange={(e) => setRename(e.target.value)} aria-label={t('guitar.titleLabel')} className="min-h-[44px] flex-1" />
          <Button type="submit" size="sm" disabled={!rename.trim()}>
            <Check size={14} />
          </Button>
        </form>
      )}
      <div className="px-3">
        <ProgressBar percent={p.percent} label={mod.title} />
      </div>
      {!collapsed && (
        <div className="space-y-3 px-3 pb-3 pt-2">
          {mod.checklist.length > 0 && (
            <div>
              <p className="label-text uppercase tracking-label text-label">{t('guitar.checklistTitle')}</p>
              <ul className="mt-1 space-y-1">
                {mod.checklist.map((row) => (
                  <li key={row.id} className="flex min-h-[44px] items-center gap-2">
                    <input
                      type="checkbox"
                      checked={row.done}
                      onChange={(e) => void toggleChecklistRow(mod.id!, row.id, e.target.checked)}
                      aria-label={row.text}
                      className="h-5 w-5 shrink-0 accent-[rgb(var(--accent))]"
                    />
                    <span className={row.done ? 'flex-1 text-sm text-muted line-through' : 'flex-1 text-sm text-ink'}>
                      {row.text}
                    </span>
                    <button
                      type="button"
                      aria-label={t('common.delete')}
                      onClick={() => void removeChecklistRow(mod.id!, row.id)}
                      className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:text-danger"
                    >
                      <Trash size={13} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <form
            className="flex items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (!newRow.trim()) return
              void addChecklistRow(mod.id!, newRow).then(() => setNewRow(''))
            }}
          >
            <Input
              value={newRow}
              onChange={(e) => setNewRow(e.target.value)}
              placeholder={t('guitar.addChecklistRow')}
              aria-label={t('guitar.addChecklistRow')}
              className="min-h-[44px] flex-1"
            />
            <Button type="submit" size="sm" disabled={!newRow.trim()}>
              <Plus size={14} weight="bold" />
            </Button>
          </form>

          <ul className="divide-y divide-line">
            {mine.map((item) =>
              props.visibleIds.has(item.id!) ? (
                <ItemRow
                  key={item.id}
                  item={item}
                  current={props.currentItemId === item.id}
                  onOpen={() => props.onOpenItem(item.id!)}
                  onAdvance={() => props.onAdvance(item)}
                  onMarkHere={() => props.onMarkHere(item)}
                />
              ) : null
            )}
          </ul>

          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (!newItemTitle.trim()) return
              void createItem({
                courseId: props.courseId,
                gradeId: mod.gradeId,
                moduleId: mod.id!,
                title: newItemTitle,
                type: newItemType
              }).then(() => setNewItemTitle(''))
            }}
          >
            <Input
              value={newItemTitle}
              onChange={(e) => setNewItemTitle(e.target.value)}
              placeholder={t('guitar.newItem')}
              aria-label={t('guitar.newItem')}
              className="min-h-[44px] min-w-[10rem] flex-1"
            />
            <select
              value={newItemType}
              onChange={(e) => setNewItemType(e.target.value as GuitarItemType)}
              aria-label={t('guitar.titleLabel')}
              className="min-h-[44px] rounded-[2px] border border-field-line bg-field px-2 text-sm text-ink focus-ring"
            >
              {ITEM_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(TYPE_LABELS[type])}
                </option>
              ))}
            </select>
            <Button type="submit" size="sm" disabled={!newItemTitle.trim()}>
              <Plus size={14} weight="bold" />
            </Button>
          </form>

          <label className="block">
            <span className="label-text uppercase tracking-label text-label">{t('guitar.moduleNote')}</span>
            <textarea
              key={mod.id}
              defaultValue={mod.note}
              onBlur={(e) => void setModuleNote(mod.id!, e.target.value)}
              rows={2}
              className="mt-1 w-full rounded-[6px] border border-field-line bg-field px-3 py-2 text-sm leading-relaxed text-ink focus-ring"
            />
          </label>

          {!mod.done ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (moduleReadyToComplete(mod, mine)) {
                  void setModuleDone(mod.id!, true)
                } else {
                  props.onRequestDoneModule(mod.id!)
                }
              }}
            >
              <Check size={14} weight="bold" /> {t('guitar.markModuleDone')}
            </Button>
          ) : (
            <span className="inline-flex min-h-[44px] items-center gap-1.5 label-text font-medium text-success">
              <Check size={14} weight="bold" /> {t('guitar.moduleDone')}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

function ItemRow({
  item,
  current,
  onOpen,
  onAdvance,
  onMarkHere
}: {
  item: GuitarItem
  current: boolean
  onOpen: () => void
  onAdvance: () => void
  onMarkHere: () => void
}) {
  const { t } = useTranslation()
  return (
    <li className="flex items-center gap-1 py-1">
      <button
        type="button"
        onClick={onOpen}
        className="focus-ring flex min-h-[44px] min-w-0 flex-1 items-center gap-2 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm text-ink">
            {current && <Flag size={12} weight="fill" className="mr-1 inline-block text-accent-text" aria-hidden="true" />}
            {item.title}
          </span>
          <span className="label-text text-muted">
            {t(TYPE_LABELS[item.type])}
            {item.targetBpm != null ? ` · ${item.targetBpm} BPM` : ''}
          </span>
        </span>
      </button>
      <button
        type="button"
        onClick={() => void moveItem(item.id!, -1)}
        aria-label={t('guitar.moveUp')}
        className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:text-ink"
      >
        <ArrowUp size={13} />
      </button>
      <button
        type="button"
        onClick={() => void moveItem(item.id!, 1)}
        aria-label={t('guitar.moveDown')}
        className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:text-ink"
      >
        <ArrowDown size={13} />
      </button>
      <button
        type="button"
        onClick={onMarkHere}
        aria-label={`${t('guitar.setHere')}: ${item.title}`}
        aria-pressed={current}
        className={`focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full transition-colors ${
          current ? 'text-accent-text' : 'text-muted hover:text-accent-text'
        }`}
      >
        <Flag size={14} weight={current ? 'fill' : 'regular'} />
      </button>
      <button
        type="button"
        onClick={onAdvance}
        aria-label={`${t(STATUS_LABELS[item.status])}: ${item.title}`}
        className="focus-ring inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-full border border-line bg-surface-2 px-2.5 label-text font-medium text-ink transition-colors hover:border-accent/50"
      >
        <span
          aria-hidden="true"
          className={
            item.status === 'comfortable'
              ? 'h-2 w-2 rounded-full bg-success'
              : item.status === 'practising'
                ? 'h-2 w-2 rounded-full bg-accent'
                : item.status === 'watched'
                  ? 'h-2 w-2 rounded-full bg-warning'
                  : 'h-2 w-2 rounded-full border border-muted'
          }
        />
        {t(STATUS_LABELS[item.status])}
      </button>
    </li>
  )
}

function AddGradeRow({ courseId, onCreated }: { courseId: number; onCreated?: (id: number) => void }) {
  const { t } = useTranslation()
  const [title, setTitle] = useState('')
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (!title.trim()) return
        void createGrade(courseId, title).then((id) => {
          setTitle('')
          onCreated?.(id)
        })
      }}
    >
      <Input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={t('guitar.newGrade')}
        aria-label={t('guitar.newGrade')}
        className="min-h-[44px] flex-1"
      />
      <Button type="submit" size="sm" disabled={!title.trim()}>
        <Plus size={14} weight="bold" /> {t('guitar.newGrade')}
      </Button>
    </form>
  )
}

function AddModuleRow({
  courseId,
  grades,
  fixedGradeId
}: {
  courseId: number
  grades: import('../types').GuitarGrade[]
  fixedGradeId?: number
}) {
  const { t } = useTranslation()
  const [title, setTitle] = useState('')
  const [gradeId, setGradeId] = useState<string>(fixedGradeId != null ? String(fixedGradeId) : '')
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (!title.trim()) return
        void createModule(courseId, gradeId ? Number(gradeId) : null, title).then(() => setTitle(''))
      }}
    >
      <Input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={t('guitar.newModule')}
        aria-label={t('guitar.newModule')}
        className="min-h-[44px] min-w-[10rem] flex-1"
      />
      {fixedGradeId == null && grades.length > 0 && (
        <select
          value={gradeId}
          onChange={(e) => setGradeId(e.target.value)}
          aria-label={t('guitar.newGrade')}
          className="min-h-[44px] rounded-[2px] border border-field-line bg-field px-2 text-sm text-ink focus-ring"
        >
          <option value="">{t('guitar.noParentLabel')}</option>
          {grades.map((g) => (
            <option key={g.id} value={String(g.id)}>
              {g.title}
            </option>
          ))}
        </select>
      )}
      <Button type="submit" size="sm" disabled={!title.trim()}>
        <Plus size={14} weight="bold" /> {t('guitar.newModule')}
      </Button>
    </form>
  )
}

function ItemSheet({
  item,
  moduleTitle,
  onClose,
  onPractise,
  onOpenMetronome
}: {
  item: GuitarItem
  moduleTitle: string
  onClose: () => void
  onPractise: () => void
  onOpenMetronome: (bpm: number | null) => void
}) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const [title, setTitle] = useState(item.title)
  const [url, setUrl] = useState(item.url)
  const [bpm, setBpm] = useState(item.targetBpm != null ? String(item.targetBpm) : '')
  const [logOpen, setLogOpen] = useState(false)
  const [logMinutes, setLogMinutes] = useState('25')
  const [logBpm, setLogBpm] = useState(item.targetBpm != null ? String(item.targetBpm) : '')
  const [logMetricLabel, setLogMetricLabel] = useState('')
  const [logMetricValue, setLogMetricValue] = useState('')
  const [logMetricUnit, setLogMetricUnit] = useState('')
  const [logNote, setLogNote] = useState('')
  const [logSaved, setLogSaved] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const logs = useLiveQuery(() => db.practiceLogs.toArray(), []) ?? []
  const urlValid = url.trim() === '' || validGuitarUrl(url)

  async function saveLog() {
    await addPracticeLog({
      date: todayKey(),
      minutes: Number(logMinutes) || 0,
      itemId: item.id!,
      moduleId: item.moduleId,
      bpm: logBpm ? Number(logBpm) : null,
      metricLabel: logMetricLabel,
      metricValue: logMetricValue ? Number(logMetricValue) : null,
      metricUnit: logMetricUnit,
      note: logNote
    })
    setLogSaved(true)
    window.setTimeout(() => setLogSaved(false), 2500)
  }

  return (
    <Modal open onClose={onClose} title={item.title} subtitle={moduleTitle}>
      <div className="space-y-5">
        <label className="block">
          <span className="label-text uppercase tracking-label text-label">{t('guitar.titleLabel')}</span>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => void updateGuitarItem(item.id!, { title })}
            className="mt-1 min-h-[44px]"
          />
        </label>

        <div>
          <p className="label-text uppercase tracking-label text-label">{t('guitar.statusComfortable')}</p>
          <div className="mt-1.5 flex flex-wrap gap-2" role="group" aria-label={item.title}>
            {STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                aria-pressed={item.status === status}
                onClick={async () => {
                  const snapshot = await snapshotGuitarItem(item.id!)
                  await setItemStatus(item.id!, status)
                  if (snapshot) pushUndo(snapshot)
                }}
                className={`focus-ring min-h-[44px] rounded-full border px-3 label-text font-medium transition-colors ${
                  item.status === status
                    ? 'border-accent bg-accent-soft text-accent-text'
                    : 'border-line text-muted hover:border-accent/50 hover:text-accent-text'
                }`}
              >
                {t(STATUS_LABELS[status])}
              </button>
            ))}
          </div>
        </div>

        <label className="block">
          <span className="label-text uppercase tracking-label text-label">{t('guitar.itemUrl')}</span>
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onBlur={() => {
              if (validGuitarUrl(url) || url.trim() === '') void updateGuitarItem(item.id!, { url: url.trim() })
            }}
            placeholder="https://…"
            className="mt-1 min-h-[44px]"
          />
          <span className="mt-1 block text-xs leading-relaxed text-muted">{t('guitar.itemUrlHint')}</span>
          {!urlValid && (
            <span role="alert" className="mt-1 block text-xs text-danger">
              {t('guitar.invalidUrl')}
            </span>
          )}
        </label>

        {url.trim() !== '' && validGuitarUrl(url) && (
          <a
            href={url.trim()}
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 label-text font-medium text-accent-text"
          >
            <LinkSimple size={14} /> {t('guitar.openLesson')}
          </a>
        )}

        <div className="flex flex-wrap items-end gap-2">
          <label className="block">
            <span className="label-text uppercase tracking-label text-label">{t('guitar.targetBpm')}</span>
            <Input
              type="number"
              inputMode="numeric"
              value={bpm}
              onChange={(e) => setBpm(e.target.value)}
              onBlur={() =>
                void updateGuitarItem(item.id!, {
                  targetBpm: bpm.trim() ? Math.max(1, Math.round(Number(bpm) || 0)) : null
                })
              }
              className="mt-1 min-h-[44px] w-28"
            />
          </label>
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              void updateGuitarItem(item.id!, { targetBpm: settings.refresh.metronome.bpm }).then(() =>
                setBpm(String(settings.refresh.metronome.bpm))
              )
            }
          >
            {t('guitar.saveBpmToItem')}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onOpenMetronome(item.targetBpm)}>
            {t('guitar.openMetronome')}
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={onPractise}>
            <Play size={14} weight="fill" /> {t('guitar.practiseNow')}
          </Button>
          <Button variant="ghost" onClick={() => setLogOpen((v) => !v)} aria-expanded={logOpen}>
            {t('guitar.logPractice')}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              void addItem('task', item.title, { scheduledFor: todayKey(), guitarItemId: item.id! }).then(onClose)
            }}
          >
            {t('guitar.addToToday')}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              window.location.hash = `/notes?c=new:item:${item.id}`
            }}
          >
            <Notebook size={14} /> {t('notes.addNote')}
          </Button>
        </div>

        {logOpen && (
          <div className="space-y-3 rounded-[6px] border border-line px-3 py-3">
            <label className="block">
              <span className="label-text uppercase tracking-label text-label">{t('guitar.logMinutes')}</span>
              <Input type="number" inputMode="numeric" value={logMinutes} onChange={(e) => setLogMinutes(e.target.value)} className="mt-1 min-h-[44px]" />
            </label>
            <label className="block">
              <span className="label-text uppercase tracking-label text-label">{t('guitar.logBpm')}</span>
              <Input type="number" inputMode="numeric" value={logBpm} onChange={(e) => setLogBpm(e.target.value)} className="mt-1 min-h-[44px]" />
            </label>
            <label className="block">
              <span className="label-text uppercase tracking-label text-label">{t('guitar.logMetricLabel')}</span>
              <Input
                value={logMetricLabel}
                onChange={(e) => setLogMetricLabel(e.target.value)}
                list="guitar-metric-labels"
                className="mt-1 min-h-[44px]"
              />
              <datalist id="guitar-metric-labels">
                {metricLabels(logs).map((label) => (
                  <option key={label} value={label} />
                ))}
              </datalist>
            </label>
            <div className="flex gap-2">
              <label className="block flex-1">
                <span className="label-text uppercase tracking-label text-label">{t('guitar.logMetricValue')}</span>
                <Input type="number" inputMode="decimal" value={logMetricValue} onChange={(e) => setLogMetricValue(e.target.value)} className="mt-1 min-h-[44px]" />
              </label>
              <label className="block flex-1">
                <span className="label-text uppercase tracking-label text-label">{t('guitar.logMetricUnit')}</span>
                <Input value={logMetricUnit} onChange={(e) => setLogMetricUnit(e.target.value)} className="mt-1 min-h-[44px]" />
              </label>
            </div>
            <label className="block">
              <span className="label-text uppercase tracking-label text-label">{t('guitar.logNote')}</span>
              <Input value={logNote} onChange={(e) => setLogNote(e.target.value)} className="mt-1 min-h-[44px]" />
            </label>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={() => void saveLog()}>
                {t('guitar.logSave')}
              </Button>
              {logSaved && (
                <span role="status" className="label-text text-success">
                  {t('guitar.logSaved')}
                </span>
              )}
            </div>
          </div>
        )}

        <ParentNotes parentType="item" parentId={item.id!} />

        <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)}>
          <Trash size={14} /> {t('notes.delete')}
        </Button>

        <ConfirmDialog
          open={confirmDelete}
          onClose={() => setConfirmDelete(false)}
          onConfirm={() => {
            void deleteGuitarItemWithUndo(item.id!).then(() => {
              setConfirmDelete(false)
              onClose()
            })
          }}
          title={t('guitar.deleteItemTitle')}
          body={t('guitar.deleteItemBody', { title: item.title })}
          confirmLabel={t('guitar.deleteItemTitle')}
          tone="danger"
        />
      </div>
    </Modal>
  )
}

function CreateCourseDialog({
  open,
  onClose,
  onCreated
}: {
  open: boolean
  onClose: () => void
  onCreated: (id: number) => void
}) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [provider, setProvider] = useState('')
  const [url, setUrl] = useState('')
  const [mode, setMode] = useState<'empty' | 'template' | 'bulk'>('empty')
  const [bulkText, setBulkText] = useState('')
  const [busy, setBusy] = useState(false)
  const parsed = useMemo(() => parseBulkPaste(bulkText), [bulkText])
  const previewItems = parsed.modules.reduce((sum, m) => sum + m.items.length, 0)

  async function create() {
    if (!name.trim() || busy) return
    setBusy(true)
    try {
      const courseId = await createCourse({ name, provider, url })
      if (mode === 'template') {
        for (const title of [t('guitar.templateGrade1'), t('guitar.templateGrade2'), t('guitar.templateGrade3')]) {
          await createGrade(courseId, title)
        }
      } else if (mode === 'bulk') {
        let targetModuleId: number | null = null
        const leading = parsed.modules[0]
        if (leading && leading.title === '' && leading.items.length > 0) {
          targetModuleId = await createModule(courseId, null, t('guitar.newModule'))
        }
        await bulkCreate(courseId, null, targetModuleId, parsed)
      }
      onCreated(courseId)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t('guitar.newCourse')}>
      <div className="space-y-5">
        <label className="block">
          <span className="label-text uppercase tracking-label text-label">{t('guitar.courseName')}</span>
          <Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 min-h-[44px]" />
        </label>
        <label className="block">
          <span className="label-text uppercase tracking-label text-label">{t('guitar.provider')}</span>
          <Input value={provider} onChange={(e) => setProvider(e.target.value)} className="mt-1 min-h-[44px]" />
        </label>
        <label className="block">
          <span className="label-text uppercase tracking-label text-label">{t('guitar.courseUrl')}</span>
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" className="mt-1 min-h-[44px]" />
        </label>

        <div className="flex flex-wrap gap-2" role="group" aria-label={t('guitar.newCourse')}>
          {(
            [
              ['empty', 'guitar.modeEmpty'],
              ['template', 'guitar.modeTemplate'],
              ['bulk', 'guitar.modeBulk']
            ] as const
          ).map(([value, labelKey]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
              className={`focus-ring min-h-[44px] rounded-full border px-3 label-text font-medium transition-colors ${
                mode === value
                  ? 'border-accent bg-accent-soft text-accent-text'
                  : 'border-line text-muted hover:border-accent/50 hover:text-accent-text'
              }`}
            >
              {t(labelKey)}
            </button>
          ))}
        </div>

        {mode === 'template' && (
          <p className="text-xs leading-relaxed text-muted">{t('guitar.templateNote')}</p>
        )}

        {mode === 'bulk' && (
          <div>
            <p className="text-xs leading-relaxed text-muted">{t('guitar.bulkHint')}</p>
            <textarea
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              rows={8}
              aria-label={t('guitar.modeBulk')}
              className="mt-2 w-full rounded-[6px] border border-field-line bg-field px-3 py-2 text-sm leading-relaxed text-ink focus-ring"
            />
            <p className="mt-1.5 label-text text-muted" role="status">
              {t('guitar.bulkPreview', {
                modules: parsed.modules.filter((m) => m.title).length,
                items: previewItems,
                duplicates: parsed.duplicatesSkipped
              })}
            </p>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button onClick={() => void create()} disabled={busy || !name.trim()}>
            {t('guitar.create')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
