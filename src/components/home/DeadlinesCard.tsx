import { useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { ArrowRight, CalendarBlank, Plus } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { addItem, completeItem } from '../../db/actions'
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
  onNavigate: (page: Page) => void
}

export function DeadlinesCard({ onNavigate }: DeadlinesCardProps) {
  const { t } = useTranslation()
  const [addOpen, setAddOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [due, setDue] = useState(addDays(todayKey(), 3))
  const [saving, setSaving] = useState(false)

  const deadlines = useLiveQuery(async () => {
    const rows = await db.items.toArray()
    return rows
      .filter((item) => item.kind === 'deadline' && !item.done)
      .sort((a, b) => (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31'))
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
      <Card className="flex h-full flex-col rounded-[2px]">
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div>
            <SectionLabel>{t('home.deadlines.section')}</SectionLabel>
            <h2 className="mt-2 font-display text-[19px] leading-tight">{t('home.deadlines.heading')}</h2>
          </div>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            aria-label={t('home.deadlines.addAria')}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-[2px] border border-line text-muted transition-colors hover:border-accent/50 hover:text-accent-text focus-ring"
          >
            <Plus size={15} weight="bold" />
          </button>
        </div>

        {deadlines.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <CalendarBlank size={22} className="mx-auto text-line" />
            <p className="mt-2 text-sm text-muted">{t('home.deadlines.empty')}</p>
            <p className="mt-0.5 text-[11px] text-muted">{t('home.deadlines.emptyHint')}</p>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {deadlines.slice(0, 3).map((deadline) => (
              <li key={deadline.id} className="flex items-center gap-3 px-4 py-3">
                <TickButton done={false} label={t('items.complete')} onToggle={() => void completeItem(deadline)} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] leading-snug text-ink">{deadline.title}</p>
                  <p className={cn('mt-0.5 text-[11px]', deadline.dueDate ? URGENCY_CLASS[deadlineUrgency(deadline.dueDate)] : 'text-muted')}>
                    {deadline.dueDate ? `${formatShort(deadline.dueDate)} · ${deadlineLabel(deadline.dueDate)}` : t('home.deadlines.noDate')}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line px-4 py-3">
          <p className="text-[11px] text-muted">
            {deadlines.length > 3
              ? t('home.deadlines.more', { count: deadlines.length - 3 })
              : t('home.deadlines.total', { count: deadlines.length })}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('later')}
            className="inline-flex items-center gap-1 text-[12px] text-ink transition-colors hover:text-accent-text focus-ring"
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
        <form onSubmit={submit} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted">{t('home.deadlines.what')}</span>
            <Input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={t('home.deadlines.placeholder')}
              autoFocus
              maxLength={200}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted">{t('home.deadlines.lastDay')}</span>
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
