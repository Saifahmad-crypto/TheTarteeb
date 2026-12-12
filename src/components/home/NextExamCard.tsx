import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Exam } from '@phosphor-icons/react'
import { getExams, getSubjects } from '../../db/actions'
import type { Page } from '../../types'
import { examCountdownKind, examDaysLeft, nextExamWithin } from '../../features/academics/exams'

export function NextExamCard({
  onNavigate
}: {
  onNavigate: (page: Page, options?: { category?: string; edit?: number }) => void
}) {
  const { t } = useTranslation()
  const next = useLiveQuery(async () => {
    const [exams, subjects] = await Promise.all([getExams(), getSubjects()])
    const exam = nextExamWithin(exams, 30)
    if (!exam) return null
    return { exam, subject: subjects.find((subject) => subject.id === exam.subjectId) }
  }, [])

  if (!next) return null
  const kind = examCountdownKind(next.exam.date)
  const days = examDaysLeft(next.exam.date)
  const when =
    kind === 'today'
      ? t('academics.exams.today')
      : kind === 'tomorrow'
        ? t('academics.exams.tomorrow')
        : t('academics.exams.daysLeft', { count: days })

  return (
    <button
      type="button"
      onClick={() => onNavigate('academics', { category: 'exams' })}
      className="flex min-h-[44px] w-full items-center gap-2.5 rounded-xs border border-accent/35 bg-accent/[0.06] px-3.5 py-2.5 text-left transition-colors hover:border-accent/60 focus-ring"
    >
      <Exam size={17} className="shrink-0 text-accent-text" />
      <span className="min-w-0 flex-1 label-text text-ink">
        {t('nextExam.line', {
          subject: next.subject?.name ?? t('academics.exams.unknownSubject'),
          when
        })}
      </span>
      <ArrowRight size={14} className="shrink-0 text-accent-text" />
    </button>
  )
}
