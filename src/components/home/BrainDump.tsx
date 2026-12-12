import { useRef, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { ArrowElbowDownLeft, PencilSimple } from '@phosphor-icons/react'
import { addItem } from '../../db/actions'
import { db } from '../../db/db'
import { todayKey } from '../../lib/dates'
import { VoiceInputButton } from './VoiceInputButton'

export function BrainDump({
  autoFocus = false,
  highlight = null
}: {
  autoFocus?: boolean
  highlight?: { id: number; title: string } | null
}) {
  const { t } = useTranslation()
  const [value, setValue] = useState('')
  const [adding, setAdding] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const inboxCount = useLiveQuery(async () => {
    const rows = await db.items.toArray()
    return rows.filter(
      (item) => item.kind === 'task' && !item.done && item.scheduledFor !== todayKey()
    ).length
  }, []) ?? 0

  async function submit(event: FormEvent) {
    event.preventDefault()
    const title = value.trim()
    if (!title || adding) return
    setAdding(true)
    await addItem('task', title)
    setValue('')
    setAdding(false)
    inputRef.current?.focus()
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <div className="field-shell flex items-center gap-3 rounded-sm border border-field-line bg-field px-4">
        <PencilSimple size={18} className="shrink-0 text-muted" aria-hidden="true" />
        <input
          ref={inputRef}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          autoFocus={autoFocus}
          enterKeyHint="done"
          placeholder={t('home.brainDump.placeholder')}
          aria-label={t('home.brainDump.aria')}
          className="h-14 min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-placeholder"
        />
        <VoiceInputButton
          onTranscript={(transcript) => setValue((prev) => (prev + ' ' + transcript).trim())}
        />
        <button
          type="submit"
          disabled={!value.trim() || adding}
          aria-label={t('home.brainDump.add')}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xs bg-accent text-on-accent transition-colors duration-fast ease-out hover:bg-accent-hover active:translate-y-px active:bg-accent-pressed focus-ring disabled:cursor-not-allowed disabled:opacity-[var(--button-disabled-opacity)]"
        >
          <ArrowElbowDownLeft size={18} weight="bold" />
        </button>
      </div>
      {highlight && (
        <div className="animate-rise rounded-xs border border-accent/40 bg-accent-soft px-3 py-2">
          <p className="selectable truncate label-text text-ink">{highlight.title}</p>
        </div>
      )}
      <p className="px-1 label-text leading-relaxed text-muted">
        {t('home.brainDump.hint')}
        {inboxCount > 0 && <span className="ml-1 text-muted">{t('home.brainDump.inbox', { count: inboxCount })}</span>}
      </p>
    </form>
  )
}
