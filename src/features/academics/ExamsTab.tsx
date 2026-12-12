import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { CalendarBlank, DownloadSimple, Exam as ExamIcon, PencilSimple, Plus, Trash } from '@phosphor-icons/react'
import { db } from '../../db/db'
import {
  deleteExam,
  getCurrentSemester,
  getExams,
  getSubjects
} from '../../db/actions'
import type { Exam, Subject, SyllabusChapter } from '../../types'
import {
  chaptersPerDay,
  examCountdownKind,
  examDaysLeft,
  formatChaptersPerDay,
  pastExams,
  upcomingExams
} from './exams'
import { syllabusProgress } from './syllabus'
import { ExamDialog } from './ExamDialog'
import { Card, SectionLabel } from '../../components/ui/Card'
import { buildIcs, downloadIcs, slug } from '../reminders/ics'
import { formatShort } from '../../lib/dates'

function examTitle(exam: Exam, t: (key: string) => string): string {
  if (exam.kind === 'other') return exam.customName || t('academics.exams.kinds.other')
  return t(`academics.exams.kinds.${exam.kind}`)
}

function examIcs(exam: Exam, subject: Subject | undefined, title: string, notes: string): void {
  const [year, month, day] = exam.date.split('-').map(Number)
  const [hour, minute] = exam.startTime ? exam.startTime.split(':').map(Number) : [0, 0]
  const start = new Date(year, (month ?? 1) - 1, day ?? 1, hour ?? 0, minute ?? 0)
  const end = new Date(start.getTime() + 60 * 60_000)
  const label = subject?.name ? `${subject.name} · ${title}` : title
  const content = buildIcs(
    [
      {
        uid: `exam-${exam.id}@tarteeb`,
        start,
        end,
        summary: label,
        description: notes || undefined,
        location: exam.room ?? undefined,
        alarmMinutes: [24 * 60, 60],
        floating: true,
        allDay: exam.startTime == null
      }
    ],
    'Tarteeb exams'
  )
  downloadIcs(`tarteeb-exam-${slug(label)}.ics`, content)
}

function ExamRow({
  exam,
  subject,
  chapters,
  onEdit
}: {
  exam: Exam
  subject: Subject | undefined
  chapters: SyllabusChapter[]
  onEdit: () => void
}) {
  const { t } = useTranslation()
  const progress = syllabusProgress(chapters)
  const remaining = chapters.filter((chapter) => chapter.status === 'not_started').length
  const perDay = chaptersPerDay(remaining, examDaysLeft(exam.date))
  const kind = examCountdownKind(exam.date)
  const title = examTitle(exam, t)

  return (
    <div className="border-t border-line px-4 py-3 first:border-t-0">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="selectable break-words text-sm font-medium text-ink">
            {subject?.name ?? t('academics.exams.unknownSubject')} · {title}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 label-text text-muted">
            <span className="inline-flex items-center gap-1">
              <CalendarBlank size={12} /> {formatShort(exam.date)}
              {exam.startTime ? ` · ${exam.startTime}` : ''}
            </span>
            {exam.room && <span>{exam.room}</span>}
            <span className={kind === 'past' ? 'text-danger' : 'text-accent-text'}>
              {kind === 'past'
                ? t('academics.exams.past')
                : kind === 'today'
                  ? t('academics.exams.today')
                  : kind === 'tomorrow'
                    ? t('academics.exams.tomorrow')
                    : t('academics.exams.daysLeft', { count: examDaysLeft(exam.date) })}
            </span>
          </p>
        </div>
        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={() => examIcs(exam, subject, title, exam.notes)}
            aria-label={t('items.addToCalendar')}
            title={t('items.addToCalendar')}
            className="grid h-11 w-11 place-items-center rounded-full text-muted transition-colors hover:text-accent-text focus-ring"
          >
            <DownloadSimple size={15} />
          </button>
          <button
            type="button"
            onClick={onEdit}
            aria-label={t('academics.exams.edit')}
            className="grid h-11 w-11 place-items-center rounded-full text-muted transition-colors hover:text-accent-text focus-ring"
          >
            <PencilSimple size={15} />
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm(t('academics.exams.deleteConfirm', { title }))) {
                void deleteExam(exam.id!)
              }
            }}
            aria-label={t('academics.exams.delete')}
            className="grid h-11 w-11 place-items-center rounded-full text-muted transition-colors hover:text-danger focus-ring"
          >
            <Trash size={15} />
          </button>
        </div>
      </div>

      {kind !== 'past' && (
        <div className="mt-2 rounded-[2px] border border-line bg-field/60 px-2.5 py-2">
          <p className="label-text tabular-nums text-muted">
            {progress.total > 0
              ? t('academics.exams.syllabusLine', {
                  studied: progress.studiedPct,
                  remaining,
                  perDay: formatChaptersPerDay(perDay)
                })
              : t('academics.exams.noSyllabus')}
          </p>
          {progress.total > 0 && perDay == null && remaining > 0 && (
            <p className="mt-0.5 label-text text-accent-text">{t('academics.exams.finishToday')}</p>
          )}
        </div>
      )}
    </div>
  )
}

export function ExamsTab() {
  const { t } = useTranslation()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Exam | null>(null)
  const semester = useLiveQuery(() => getCurrentSemester(), [])
  const subjects = useLiveQuery(
    () => (semester?.id != null ? getSubjects(semester.id) : Promise.resolve([] as Subject[])),
    [semester?.id]
  )
  const exams = useLiveQuery(
    () => (semester?.id != null ? getExams(semester.id) : Promise.resolve([] as Exam[])),
    [semester?.id]
  )
  const chapters = useLiveQuery(
    () =>
      semester?.id != null
        ? db.syllabusChapters.where('semesterId').equals(semester.id).toArray()
        : Promise.resolve([] as SyllabusChapter[]),
    [semester?.id]
  )

  const activeSubjects = (subjects ?? []).filter((subject) => !subject.archived)
  const all = exams ?? []
  const upcoming = upcomingExams(all)
  const past = pastExams(all)
  const subjectById = new Map(activeSubjects.map((subject) => [subject.id, subject]))

  function openAdd() {
    setEditing(null)
    setDialogOpen(true)
  }

  function openEdit(exam: Exam) {
    setEditing(exam)
    setDialogOpen(true)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div>
          <SectionLabel>{t('academics.tabExams')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.25rem] leading-tight">{t('academics.exams.heading')}</h2>
        </div>
        <button
          type="button"
          onClick={openAdd}
          disabled={activeSubjects.length === 0}
          aria-label={t('academics.exams.addTitle')}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line bg-accent text-on-accent hover:bg-accent-hover disabled:opacity-40 focus-ring"
        >
          <Plus size={16} weight="bold" />
        </button>
      </div>

      {activeSubjects.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <ExamIcon size={22} className="mx-auto text-line" />
          <p className="mt-2 text-sm text-muted">{t('academics.syllabus.noSubject')}</p>
          <p className="mt-0.5 label-text text-muted">{t('academics.syllabus.noSubjectHint')}</p>
        </div>
      ) : all.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <ExamIcon size={22} className="mx-auto text-line" />
          <p className="mt-2 text-sm text-muted">{t('academics.exams.empty')}</p>
          <p className="mt-0.5 label-text text-muted">{t('academics.exams.emptyHint')}</p>
        </div>
      ) : (
        <div className="space-y-3 px-4">
          <Card>
            {upcoming.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted">{t('academics.exams.noUpcoming')}</p>
            ) : (
              upcoming.map((exam) => (
                <ExamRow
                  key={exam.id}
                  exam={exam}
                  subject={subjectById.get(exam.subjectId)}
                  chapters={(chapters ?? []).filter((chapter) => chapter.subjectId === exam.subjectId)}
                  onEdit={() => openEdit(exam)}
                />
              ))
            )}
          </Card>

          {past.length > 0 && (
            <details className="rounded-sm border border-line bg-surface">
              <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between px-4 py-2 label-text font-semibold uppercase tracking-label text-muted focus-ring">
                {t('academics.exams.pastSection', { count: past.length })}
              </summary>
              <div className="border-t border-line">
                {past.map((exam) => (
                  <ExamRow
                    key={exam.id}
                    exam={exam}
                    subject={subjectById.get(exam.subjectId)}
                    chapters={(chapters ?? []).filter((chapter) => chapter.subjectId === exam.subjectId)}
                    onEdit={() => openEdit(exam)}
                  />
                ))}
              </div>
            </details>
          )}
        </div>
      )}

      <ExamDialog
        open={dialogOpen}
        exam={editing}
        subjects={activeSubjects}
        semesterId={semester?.id ?? null}
        onClose={() => setDialogOpen(false)}
      />
    </div>
  )
}
