import { useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { ArrowRight, CalendarBlank, Exam, Plus } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { addItem } from '../../db/actions'
import { useCompleteItem } from '../../features/subtasks/CompleteItemProvider'
import { upcomingExams } from '../../features/academics/exams'
import { addDays, deadlineLabel, deadlineUrgency, formatShort, todayKey } from '../../lib/dates'
import { cn } from '../../lib/cn'
import type { Page } from '../../types'
import { Card, SectionLabel } from '../ui/Card'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { Modal } from '../ui/Modal'
import { TickButton } from '../ui/TickButton'

const URGENCY_CLASS: Record<string, string> = {
  late: 'text-danger',
  soon: 'text-accent-text',
  week: 'text-ink/80',
  far: 'text-muted'
}

interface DeadlinesCardProps {
  onNavigate: (page: Page, options?: { category?: string }) => void
}

export function DeadlinesCard({ onNavigate }: DeadlinesCardProps) {
  const { t } = useTranslation()
  const { requestComplete } = useCompleteItem()
  const [addOpen, setAddOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [due, setDue] = useState(addDays(todayKey(), 3))
  const [saving, setSaving] = useState(false)

  const deadlines = useLiveQuery(async () => {
    const rows = await db.items.where('kind').equals('deadline').toArray()
    return rows
      .filter((item) => !item.done)
      .sort((a, b) => (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31'))
  }, []) ?? []

  const exams = useLiveQuery(async () => {
    const rows = await db.exams.toArray()
    return upcomingExams(rows).map((exam) => ({ kind: 'exam', exam }))
  }, []) ?? []

  async function submit(event: FormEvent) {
    event.preventDefault()
    const clean = title.trim()
    if (!clean || !due) return
    setSaving(true)
    await addItem('deadline', clean, { dueDate: due })
    setTitle('')
    setDue(addDays(todayKey(), 3))
    setSaving(false)
    setAddOpen(false)
  }

  return (
    <>
      <Card className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div>
            <SectionLabel>{t('home.deadlines.section')}</SectionLabel>
            <h2 className="mt-2 font-display text-[1.1875rem] font-semibold leading-tight">{t('home.deadlines.heading')}</h2>
          </div>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            aria-label={t('home.deadlines.addAria')}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line/70 bg-page/70 text-muted transition-colors hover:border-accent/50 hover:bg-accent-soft hover:text-accent-text focus-ring"
          >
            <Plus size={15} weight="bold" />
          </button>
        </div>

        {deadlines.length === 0 && exams.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <span className="mx-auto grid h-10 w-10 place-items-center rounded-full border border-line text-muted">
              <CalendarBlank size={18} />
            </span>
            <p className="mt-2 text-sm text-muted">{t('home.deadlines.empty')}</p>
            <p className="mt-0.5 label-text text-muted">{t('home.deadlines.emptyHint')}</p>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {deadlines.slice(0, 3).map((deadline) => (
              <li key={`deadline-${deadline.id}`} className="flex items-center gap-3 px-4 py-3">
                <TickButton done={false} label={t('items.complete')} onToggle={() => void requestComplete(deadline)} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm leading-snug text-ink">{deadline.title}</p>
                  <p className={cn('mt-0.5 label-text', deadline.dueDate ? URGENCY_CLASS[deadlineUrgency(deadline.dueDate)] : 'text-muted')}>
                    {deadline.dueDate ? `${formatShort(deadline.dueDate)} · ${deadlineLabel(deadline.dueDate)}` : t('home.deadlines.noDate')}
                  </p>
                </div>
              </li>
            ))}
            {exams.slice(0, 3).map((row) => {
              const { exam } = row
              const id = `exam-${exam.id}`
              return (
                <li key={id} className="flex items-center gap-3 px-4 py-3">
                  <span className="mt-3.5 ml-2 h-1.5 w-1.5 shrink-0 rounded-xs bg-line" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm leading-snug text-ink">
                      <span className="flex items-center gap-1">
                        <Exam size={14} className="shrink-0 text-accent-text" /> {t('academics.exams.examShort')}
                      </span>
                    </p>
                    <p className={cn('mt-0.5 label-text', 'text-muted')}>
                      {formatShort(exam.date)} · {exam.startTime ?? t('home.deadlines.noTime')}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line px-4 py-3">
          <p className="label-text text-muted">
            {deadlines.length > 3 || exams.length > 3
              ? t('home.deadlines.more', { count: deadlines.length + exams.length - 3 })
              : t('home.deadlines.total', { count: deadlines.length + exams.length })}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('later')}
            className="inline-flex items-center gap-1 text-xs text-ink transition-colors hover:text-accent-text focus-ring"
          >
            {t('home.deadlines.seeAll')} <ArrowRight size={12} />
          </button>
        </div>
      </Card>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={t('home.deadlines.modalTitle')}
        subtitle={t('home.deadlines.modalSubtitle')}
      >
        <form onSubmit={submit} className="space-y-5">
          <label className="block">
            <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('home.deadlines.what')}</span>
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={t('home.deadlines.placeholder')}
              autoFocus
              maxLength={200}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block label-text uppercase tracking-label text-label">{t('home.deadlines.lastDay')}</span>
            <Input type="date" value={due} onChange={(event) => setDue(event.target.value)} />
          </label>
          <Button type="submit" className="w-full" disabled={!title.trim() || !due || saving}>
            {saving ? t('home.deadlines.saving') : t('home.deadlines.submit')}
          </Button>
        </form>
      </Modal>
    </>
  )
}
