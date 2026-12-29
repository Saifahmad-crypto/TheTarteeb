import { useRef, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { ArrowElbowDownLeft, PencilSimple } from '@phosphor-icons/react'
import { addItem, addRecurrence } from '../../db/actions'
import { db } from '../../db/db'
import { todayKey } from '../../lib/dates'
import { parseQuickAdd, type QuickAddResult } from '../../lib/quickAdd'
import { useSettings } from '../../hooks/useSettings'
import { VoiceInputButton } from './VoiceInputButton'
import { QuickAddChip } from './QuickAddChip'

export function BrainDump({
  autoFocus = false,
  highlight = null
}: {
  autoFocus?: boolean
  highlight?: { id: number; title: string } | null
}) {
  const { t } = useTranslation()
  const { settings, ready } = useSettings()
  const [value, setValue] = useState('')
  const [dismissed, setDismissed] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const inboxCount = useLiveQuery(async () => {
    const rows = await db.items.toArray()
    return rows.filter(
      (item) => item.kind === 'task' && !item.done && item.scheduledFor !== todayKey()
    ).length
  }, []) ?? 0

  async function submit(event: FormEvent) {
    event.preventDefault()
    const raw = value.trim()
    if (!raw) return
    // Clear immediately: the save continues in the background, and text
    // typed meanwhile must never be wiped or have its Enter swallowed.
    setValue('')
    setDismissed(false)
    try {
      let created = false
      if (ready && settings.quickAdd.smartParsing && !dismissed) {
        const projects = await db.items.where('kind').equals('project').toArray()
        const now = new Date()
        const parsed = parseQuickAdd(
          raw,
          { today: todayKey(), minutes: now.getHours() * 60 + now.getMinutes() },
          projects.map((project) => ({ id: project.id, title: project.title })),
          'en'
        )
        created = await applyQuickAdd(parsed)
      }
      if (!created) await addItem('task', raw)
    } finally {
      inputRef.current?.focus()
    }
  }

  async function applyQuickAdd(result: QuickAddResult | null): Promise<boolean> {
    if (!result) return false
    const nowIso = new Date().toISOString()

    if (result.recurrence) {
      const recurrenceId = await addRecurrence({
        type: result.recurrence.type === 'daily' ? 'daily' : 'weekly',
        interval: 1,
        weekdays: result.recurrence.weekdays,
        monthDay: null,
        endDate: null,
        title: result.title,
        note: '',
        projectId: result.projectId,
        reminderTime: result.time ?? null,
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso
      })
      await addItem('task', result.title, {
        projectId: result.projectId,
        dueDate: result.dueDate,
        reminderTime: result.time ?? null,
        repeatId: recurrenceId,
        repeatMissedCount: 0
      })
      return true
    }
    if (result.dueDate) {
      await addItem('deadline', result.title, {
        projectId: result.projectId,
        dueDate: result.dueDate,
        reminderTime: result.time ?? null
      })
      return true
    }
    if (result.projectId != null || result.projectTitle) {
      await addItem('task', result.title, { projectId: result.projectId })
      return true
    }
    return false
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="field-shell flex items-center gap-3 rounded-md border border-field-line bg-field px-4">
        <PencilSimple size={18} className="shrink-0 text-muted" aria-hidden="true" />
        <input
          ref={inputRef}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          autoFocus={autoFocus}
          enterKeyHint="done"
          placeholder={t('home.brainDump.placeholder')}
          aria-label={t('home.brainDump.aria')}
          className="h-14 min-w-0 flex-1 border-0 bg-transparent text-base text-ink outline-none focus:outline-none focus:ring-0 placeholder:text-placeholder"
        />
        <VoiceInputButton
          onTranscript={(transcript) => setValue((prev) => (prev + ' ' + transcript).trim())}
        />
        <button
          type="submit"
          disabled={!value.trim()}
          aria-label={t('home.brainDump.add')}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-on-accent transition-colors duration-fast ease-out hover:bg-accent-hover active:scale-95 active:bg-accent-pressed focus-ring disabled:cursor-not-allowed disabled:opacity-[var(--button-disabled-opacity)]"
        >
          <ArrowElbowDownLeft size={18} weight="bold" />
        </button>
      </div>
      {highlight && (
        <div className="animate-rise rounded-xs border border-accent/40 bg-accent-soft px-3 py-2">
          <p className="selectable truncate label-text text-ink">{highlight.title}</p>
        </div>
      )}
      {!dismissed && <QuickAddChip text={value} enabled={settings.quickAdd.smartParsing} onDismiss={() => setDismissed(true)} />}
      <p className="px-1 label-text leading-relaxed text-muted">
        {t('home.brainDump.hint')}
        {inboxCount > 0 && <span className="ml-1 text-muted">{t('home.brainDump.inbox', { count: inboxCount })}</span>}
      </p>
    </form>
  )
}
