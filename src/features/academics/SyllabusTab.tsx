import { useState, type FormEvent } from 'react'
import { EmptyState } from '../../components/ui/EmptyState'
import { ParentNotes } from '../notes/ParentNotes'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { ArrowDown, ArrowUp, Books, PencilSimple, Plus, Trash } from '@phosphor-icons/react'
import { db } from '../../db/db'
import {
  addSyllabusChapter,
  addSyllabusUnit,
  deleteSyllabusUnit,
  getCurrentSemester,
  getSubjects,
  moveSyllabusUnit,
  updateSyllabusUnit
} from '../../db/actions'
import type { Subject, SyllabusChapter, SyllabusUnit } from '../../types'
import { syllabusProgress } from './syllabus'
import { ChapterRow } from './ChapterRow'
import { BulkAddDialog } from './BulkAddDialog'
import { Card, SectionLabel } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { cn } from '../../lib/cn'

function ProgressBar({ studied, revised }: { studied: number; revised: number }) {
  return (
    <div className="mt-1.5 space-y-1" aria-hidden="true">
      <div className="h-1.5 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-accent" style={{ width: `${studied}%` }} />
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-success" style={{ width: `${revised}%` }} />
      </div>
    </div>
  )
}

function ProgressText({ total, studiedPct, revisedPct }: { total: number; studiedPct: number; revisedPct: number }) {
  const { t } = useTranslation()
  return (
    <span className="label-text tabular-nums text-muted">
      {t('academics.syllabus.progress', { total, studied: studiedPct, revised: revisedPct })}
    </span>
  )
}

function UnitCard({
  unit,
  subject,
  chapters,
  canUp,
  canDown,
  onNotice
}: {
  unit: SyllabusUnit
  subject: Subject
  chapters: SyllabusChapter[]
  canUp: boolean
  canDown: boolean
  onNotice: (message: string) => void
}) {
  const { t } = useTranslation()
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(unit.title)
  const [chapterTitle, setChapterTitle] = useState('')
  const progress = syllabusProgress(chapters)

  async function saveTitle() {
    const clean = title.trim()
    if (clean && clean !== unit.title) await updateSyllabusUnit(unit.id!, { title: clean })
    setEditing(false)
  }

  async function addChapter(event: FormEvent) {
    event.preventDefault()
    const clean = chapterTitle.trim()
    if (!clean || subject.id == null || subject.semesterId == null) return
    await addSyllabusChapter(unit.id!, subject.id, subject.semesterId, clean)
    setChapterTitle('')
  }

  async function removeUnit() {
    if (!window.confirm(t('academics.syllabus.deleteUnitConfirm', { title: unit.title }))) return
    await deleteSyllabusUnit(unit.id!)
  }

  return (
    <div className="rounded-[2px] border border-line">
      <div className="flex items-start gap-1 px-2.5 py-2">
        <div className="min-w-0 flex-1">
          {editing ? (
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              onBlur={() => void saveTitle()}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void saveTitle()
                if (event.key === 'Escape') setEditing(false)
              }}
              autoFocus
              maxLength={200}
              className="h-9"
            />
          ) : (
            <p className="selectable break-words label-text font-semibold uppercase tracking-label text-label">{unit.title}</p>
          )}
          <ProgressBar studied={progress.studiedPct} revised={progress.revisedPct} />
          <ProgressText total={progress.total} studiedPct={progress.studiedPct} revisedPct={progress.revisedPct} />
        </div>
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={() => void moveSyllabusUnit(subject.id!, unit.id!, -1)}
            disabled={!canUp}
            aria-label={t('academics.syllabus.moveUp')}
            className="grid h-11 w-11 place-items-center rounded-full text-muted hover:text-ink disabled:opacity-40 focus-ring"
          >
            <ArrowUp size={14} />
          </button>
          <button
            type="button"
            onClick={() => void moveSyllabusUnit(subject.id!, unit.id!, 1)}
            disabled={!canDown}
            aria-label={t('academics.syllabus.moveDown')}
            className="grid h-11 w-11 place-items-center rounded-full text-muted hover:text-ink disabled:opacity-40 focus-ring"
          >
            <ArrowDown size={14} />
          </button>
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label={t('academics.syllabus.rename')}
            className="grid h-11 w-11 place-items-center rounded-full text-muted hover:text-accent-text focus-ring"
          >
            <PencilSimple size={14} />
          </button>
          <button
            type="button"
            onClick={() => void removeUnit()}
            aria-label={t('academics.syllabus.delete')}
            className="grid h-11 w-11 place-items-center rounded-full text-muted hover:text-danger focus-ring"
          >
            <Trash size={14} />
          </button>
        </div>
      </div>

      <ul className="px-2.5 pb-1">
        {chapters.map((chapter, index) => (
          <ChapterRow
            key={chapter.id}
            chapter={chapter}
            unit={unit}
            subject={subject}
            canUp={index > 0}
            canDown={index < chapters.length - 1}
            onNotice={onNotice}
          />
        ))}
      </ul>

      <form onSubmit={addChapter} className="flex items-center gap-1 border-t border-line px-2.5 py-2">
        <Input
          value={chapterTitle}
          onChange={(event) => setChapterTitle(event.target.value)}
          placeholder={t('academics.syllabus.chapterPlaceholder')}
          maxLength={200}
          className="h-11 min-w-0 flex-1"
        />
        <button
          type="submit"
          disabled={!chapterTitle.trim()}
          aria-label={t('academics.syllabus.addChapter')}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xs border border-accent/40 bg-accent/10 text-accent-text focus-ring disabled:opacity-40"
        >
          <Plus size={16} weight="bold" />
        </button>
      </form>
    </div>
  )
}

function SubjectSyllabus({
  subject,
  units,
  chapters,
  onNotice
}: {
  subject: Subject
  units: SyllabusUnit[]
  chapters: SyllabusChapter[]
  onNotice: (message: string) => void
}) {
  const { t } = useTranslation()
  const [unitTitle, setUnitTitle] = useState('')
  const [bulkOpen, setBulkOpen] = useState(false)
  const progress = syllabusProgress(chapters)

  async function addUnit(event: FormEvent) {
    event.preventDefault()
    const clean = unitTitle.trim()
    if (!clean || subject.id == null || subject.semesterId == null) return
    await addSyllabusUnit(subject.id, subject.semesterId, clean)
    setUnitTitle('')
  }

  return (
    <Card>
      <div className="flex items-start justify-between gap-2 px-4 pt-4">
        <div className="min-w-0 flex-1">
          <p className="selectable truncate text-sm font-medium text-ink">{subject.name}</p>
          <ProgressBar studied={progress.studiedPct} revised={progress.revisedPct} />
          <ProgressText total={progress.total} studiedPct={progress.studiedPct} revisedPct={progress.revisedPct} />
        </div>
        <Button size="sm" variant="ghost" onClick={() => setBulkOpen(true)}>
          {t('academics.syllabus.bulk')}
        </Button>
      </div>

      <div className="space-y-2 px-4 py-3">
        {units.map((unit, index) => (
          <UnitCard
            key={unit.id}
            unit={unit}
            subject={subject}
            chapters={chapters.filter((chapter) => chapter.unitId === unit.id)}
            canUp={index > 0}
            canDown={index < units.length - 1}
            onNotice={onNotice}
          />
        ))}
        {units.length === 0 && <EmptyState kind="syllabus" />}
      </div>

      <form onSubmit={addUnit} className="flex items-center gap-1 border-t border-line px-4 py-3">
        <Input
          value={unitTitle}
          onChange={(event) => setUnitTitle(event.target.value)}
          placeholder={t('academics.syllabus.unitPlaceholder')}
          maxLength={200}
          className="h-11 min-w-0 flex-1"
        />
        <Button type="submit" size="sm" disabled={!unitTitle.trim()}>
          <Plus size={14} /> {t('academics.syllabus.addUnit')}
        </Button>
      </form>

      <BulkAddDialog
        open={bulkOpen}
        subject={subject}
        units={units}
        onClose={() => setBulkOpen(false)}
      />
    </Card>
  )
}

export function SyllabusTab() {
  const { t } = useTranslation()
  const [notice, setNotice] = useState<string | null>(null)
  const semester = useLiveQuery(() => getCurrentSemester(), [])
  const subjects = useLiveQuery(
    () => (semester?.id != null ? getSubjects(semester.id) : Promise.resolve([] as Subject[])),
    [semester?.id]
  )
  const units = useLiveQuery(
    () =>
      semester?.id != null
        ? db.syllabusUnits.where('semesterId').equals(semester.id).toArray()
        : Promise.resolve([] as SyllabusUnit[]),
    [semester?.id]
  )
  const chapters = useLiveQuery(
    () =>
      semester?.id != null
        ? db.syllabusChapters.where('semesterId').equals(semester.id).toArray()
        : Promise.resolve([] as SyllabusChapter[]),
    [semester?.id]
  )

  const active = (subjects ?? []).filter((subject) => !subject.archived)
  const allChapters = chapters ?? []
  const overall = syllabusProgress(allChapters)

  function showNotice(message: string) {
    setNotice(message)
    window.setTimeout(() => setNotice(null), 3000)
  }

  return (
    <div className="space-y-4">
      <div className="px-4 pt-4">
        <SectionLabel>{t('academics.tabSyllabus')}</SectionLabel>
        <h2 className="mt-2 font-display text-[1.25rem] leading-tight">{t('academics.syllabus.heading')}</h2>
      </div>

      {allChapters.length > 0 && (
        <div className="px-4">
          <div className="rounded-[2px] border border-line px-3 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="label-text font-semibold uppercase tracking-label text-label">
                {t('academics.syllabus.overall')}
              </span>
              <ProgressText total={overall.total} studiedPct={overall.studiedPct} revisedPct={overall.revisedPct} />
            </div>
            <ProgressBar studied={overall.studiedPct} revised={overall.revisedPct} />
          </div>
        </div>
      )}

      {active.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <Books size={22} className="mx-auto text-line" />
          <p className="mt-2 text-sm text-muted">{t('academics.syllabus.noSubject')}</p>
          <p className="mt-0.5 label-text text-muted">{t('academics.syllabus.noSubjectHint')}</p>
        </div>
      ) : (
        <div className="space-y-3 px-4">
          {active.map((subject) => (
            <div key={subject.id} className="space-y-3">
              <SubjectSyllabus
                subject={subject}
                units={(units ?? [])
                  .filter((unit) => unit.subjectId === subject.id)
                  .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))}
                chapters={allChapters
                  .filter((chapter) => chapter.subjectId === subject.id)
                  .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))}
                onNotice={showNotice}
              />
              <ParentNotes parentType="subject" parentId={subject.id!} />
            </div>
          ))}
        </div>
      )}

      {notice && (
        <div className={cn('mx-4 rounded-[2px] border border-accent/40 bg-accent/10 px-3 py-2 label-text text-ink')} role="status">
          {notice}
        </div>
      )}
    </div>
  )
}
