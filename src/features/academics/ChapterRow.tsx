import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  ArrowDown,
  ArrowUp,
  ArrowsClockwise,
  BookOpen,
  Circle,
  Notebook,
  NotePencil,
  PencilSimple,
  Plus,
  Trash
} from '@phosphor-icons/react'
import type { Subject, SyllabusChapter, SyllabusUnit } from '../../types'
import {
  addItem,
  deleteSyllabusChapter,
  moveSyllabusChapter,
  scheduleToday,
  updateSyllabusChapter
} from '../../db/actions'
import { nextSyllabusStatus } from './syllabus'
import { cn } from '../../lib/cn'
import { Input } from '../../components/ui/Input'

const STATUS_META = {
  not_started: { key: 'academics.syllabus.statusNotStarted', Icon: Circle, tone: 'text-muted' },
  studied: { key: 'academics.syllabus.statusStudied', Icon: BookOpen, tone: 'text-accent-text' },
  revised: { key: 'academics.syllabus.statusRevised', Icon: ArrowsClockwise, tone: 'text-success' }
} as const

interface ChapterRowProps {
  chapter: SyllabusChapter
  unit: SyllabusUnit
  subject: Subject
  canUp: boolean
  canDown: boolean
  onNotice: (message: string) => void
}

export function ChapterRow({ chapter, unit, subject, canUp, canDown, onNotice }: ChapterRowProps) {
  const { t } = useTranslation()
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(chapter.title)
  const [noteOpen, setNoteOpen] = useState(false)
  const [note, setNote] = useState(chapter.note)
  const status = STATUS_META[chapter.status]
  const StatusIcon = status.Icon

  async function saveTitle() {
    const clean = title.trim()
    if (clean && clean !== chapter.title) {
      await updateSyllabusChapter(chapter.id!, { title: clean })
    }
    setEditing(false)
  }

  async function saveNote() {
    if (note !== chapter.note) {
      await updateSyllabusChapter(chapter.id!, { note: note.trim().slice(0, 1000) })
    }
    setNoteOpen(false)
  }

  async function createTask(toToday: boolean) {
    if (chapter.id == null) return
    const taskId = await addItem('task', chapter.title, {
      note: [subject.name, unit.title].filter(Boolean).join(' · '),
      syllabusChapterId: chapter.id
    })
    if (toToday) {
      const scheduled = await scheduleToday(taskId)
      if (!scheduled) onNotice(t('academics.syllabus.todayFull'))
      else onNotice(t('academics.syllabus.addedToToday'))
    } else {
      onNotice(t('academics.syllabus.taskCreated'))
    }
  }

  return (
    <li className="border-t border-line/70 py-2 first:border-t-0">
      <div className="flex items-start gap-1">
        {editing ? (
          <div className="min-w-0 flex-1 px-1 py-2">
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
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void updateSyllabusChapter(chapter.id!, { status: nextSyllabusStatus(chapter.status) })}
            title={t('academics.syllabus.cycleStatus')}
            aria-label={t('academics.syllabus.cycleStatus')}
            className={cn(
              'flex w-full min-h-[44px] items-start gap-2 rounded-xs px-1 py-2 text-left transition-colors hover:bg-surface-2 focus-ring',
              status.tone
            )}
          >
            <StatusIcon size={17} className="mt-0.5 shrink-0" weight={chapter.status === 'revised' ? 'bold' : 'regular'} />
            <span className="min-w-0">
              <span className="block selectable break-words text-sm text-ink">{chapter.title}</span>
              <span className={cn('mt-0.5 block label-text font-medium', status.tone)}>
                {t(status.key)}
              </span>
              {chapter.note && !noteOpen && (
                <span className="mt-0.5 block selectable break-words label-text text-muted">{chapter.note}</span>
              )}
            </span>
          </button>
        )}

        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={() => void moveSyllabusChapter(unit.id!, chapter.id!, -1)}
            disabled={!canUp}
            aria-label={t('academics.syllabus.moveUp')}
            className="grid h-11 w-11 place-items-center rounded-full text-muted transition-colors hover:text-ink disabled:opacity-40 focus-ring"
          >
            <ArrowUp size={14} />
          </button>
          <button
            type="button"
            onClick={() => void moveSyllabusChapter(unit.id!, chapter.id!, 1)}
            disabled={!canDown}
            aria-label={t('academics.syllabus.moveDown')}
            className="grid h-11 w-11 place-items-center rounded-full text-muted transition-colors hover:text-ink disabled:opacity-40 focus-ring"
          >
            <ArrowDown size={14} />
          </button>
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label={t('academics.syllabus.rename')}
            className="grid h-11 w-11 place-items-center rounded-full text-muted transition-colors hover:text-accent-text focus-ring"
          >
            <PencilSimple size={14} />
          </button>
          <button
            type="button"
            onClick={() => setNoteOpen((value) => !value)}
            aria-label={t('academics.syllabus.note')}
            className="grid h-11 w-11 place-items-center rounded-full text-muted transition-colors hover:text-accent-text focus-ring"
          >
            <NotePencil size={14} />
          </button>
          <button
            type="button"
            onClick={() => {
              window.location.hash = `/notes?c=new:chapter:${chapter.id}`
            }}
            aria-label={t('notes.addNote')}
            className="grid h-11 w-11 place-items-center rounded-full text-muted transition-colors hover:text-accent-text focus-ring"
          >
            <Notebook size={14} />
          </button>
          <button
            type="button"
            onClick={() => void deleteSyllabusChapter(chapter.id!)}
            aria-label={t('academics.syllabus.delete')}
            className="grid h-11 w-11 place-items-center rounded-full text-muted transition-colors hover:text-danger focus-ring"
          >
            <Trash size={14} />
          </button>
        </div>
      </div>

      {noteOpen && (
        <div className="mt-1 flex items-end gap-1 pl-1">
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={2}
            maxLength={1000}
            placeholder={t('academics.syllabus.notePlaceholder')}
            className="min-h-[44px] min-w-0 flex-1 rounded-xs border border-field-line bg-field px-2 py-1.5 text-sm text-ink placeholder:text-placeholder focus-ring"
          />
          <button
            type="button"
            onClick={() => void saveNote()}
            className="min-h-[44px] shrink-0 rounded-xs border border-accent/40 px-2 label-text text-accent-text focus-ring"
          >
            {t('common.save')}
          </button>
        </div>
      )}

      <div className="mt-1 flex flex-wrap gap-1 pl-1">
        <button
          type="button"
          onClick={() => void createTask(true)}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-accent/40 bg-accent/10 px-2.5 label-text font-medium text-accent-text focus-ring"
        >
          <Plus size={13} weight="bold" /> {t('academics.syllabus.addToToday')}
        </button>
        <button
          type="button"
          onClick={() => void createTask(false)}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-line px-2.5 label-text text-muted transition-colors hover:border-accent/40 hover:text-accent-text focus-ring"
        >
          <NotePencil size={13} /> {t('academics.syllabus.createTask')}
        </button>
      </div>
    </li>
  )
}
