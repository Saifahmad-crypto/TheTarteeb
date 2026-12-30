import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useTimer } from '../../hooks/useTimer'
import { NotePencil, Plus } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { addItem, addRecurrence } from '../../db/actions'
import { todayKey } from '../../lib/dates'
import { parseQuickAdd } from '../../lib/quickAdd'
import { QuickAddChip } from './QuickAddChip'
import { VoiceInputButton } from './VoiceInputButton'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import { inputClass } from '../ui/Input'
import { isDemoMode } from '../../lib/demo'

export function GlobalQuickAdd({
  open,
  onClose
}: {
  open: boolean
  onClose: () => void
}) {
  const { t } = useTranslation()
  const [value, setValue] = useState('')
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    if (open) {
      setValue('')
      setDismissed(false)
    }
  }, [open])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const raw = value.trim()
    if (!raw) return
    const projects = await db.items.where('kind').equals('project').toArray()
    const now = new Date()
    const parsed = dismissed
      ? null
      : parseQuickAdd(
          raw,
          { today: todayKey(), minutes: now.getHours() * 60 + now.getMinutes() },
          projects.map((project) => ({ id: project.id, title: project.title })),
          'en'
        )
    const nowIso = new Date().toISOString()
    if (parsed?.recurrence) {
      const recurrenceId = await addRecurrence({
        type: parsed.recurrence.type === 'daily' ? 'daily' : 'weekly',
        interval: 1,
        weekdays: parsed.recurrence.weekdays,
        monthDay: null,
        endDate: null,
        title: parsed.title,
        note: '',
        projectId: parsed.projectId,
        reminderTime: parsed.time ?? null,
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso
      })
      await addItem('task', parsed.title, {
        projectId: parsed.projectId,
        dueDate: parsed.dueDate,
        reminderTime: parsed.time ?? null,
        repeatId: recurrenceId,
        repeatMissedCount: 0
      })
    } else if (parsed?.dueDate) {
      await addItem('deadline', parsed.title, {
        projectId: parsed.projectId,
        dueDate: parsed.dueDate,
        reminderTime: parsed.time ?? null
      })
    } else if (parsed?.projectId != null || parsed?.projectTitle) {
      await addItem('task', parsed.title, { projectId: parsed.projectId })
    } else {
      await addItem('task', raw)
    }
    setValue('')
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title={t('quickAdd.title')}>
      <form onSubmit={submit} className="space-y-3">
        <div className="flex items-center gap-2">
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={t('home.brainDump.placeholder')}
            aria-label={t('home.brainDump.aria')}
            autoFocus
            className={inputClass('h-12 min-w-0 flex-1')}
          />
          <VoiceInputButton
            onTranscript={(transcript) => setValue((prev) => (prev + ' ' + transcript).trim())}
          />
        </div>
        {!dismissed && <QuickAddChip text={value} enabled onDismiss={() => setDismissed(true)} />}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={!value.trim()}>
            <Plus size={14} weight="bold" /> {t('home.brainDump.add')}
          </Button>
        </div>
        <button
          type="button"
          onClick={() => {
            onClose()
            window.location.hash = '/notes?c=new'
          }}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[6px] border border-line px-4 text-sm text-ink/90 transition-colors hover:border-accent/40 hover:bg-surface-2 focus-ring"
        >
          <NotePencil size={16} className="text-muted" /> {t('notes.new')}
        </button>
      </form>
    </Modal>
  )
}

export function GlobalQuickAddButton({ onOpen, hidden }: { onOpen: () => void; hidden: boolean }) {
  const { t } = useTranslation()
  const { state: timerState } = useTimer()
  if (hidden || (timerState.status === 'running' && window.location.hash.startsWith('#/focus'))) return null
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={t('quickAdd.title')}
      style={isDemoMode() ? { bottom: 'calc(env(safe-area-inset-bottom) + 172px)' } : undefined}
      className="fixed bottom-[calc(env(safe-area-inset-bottom)+84px)] right-4 z-[53] grid h-14 w-14 place-items-center rounded-full bg-accent text-on-accent shadow-soft transition-transform transition-colors hover:scale-105 hover:bg-accent-hover active:scale-95 focus-ring"
    >
      <Plus size={24} weight="bold" />
    </button>
  )
}
