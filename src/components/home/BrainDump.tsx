import { useRef, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowElbowDownLeft, PencilSimple } from '@phosphor-icons/react'
import { addItem } from '../../db/actions'
import { db } from '../../db/db'
import { todayKey } from '../../lib/dates'

export function BrainDump({ autoFocus = false }: { autoFocus?: boolean }) {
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
      <div className="flex items-center gap-3 rounded-[2px] border border-field-line bg-field px-3.5 transition-shadow focus-within:border-amber/50 focus-within:shadow-lamp">
        <PencilSimple size={18} className="shrink-0 text-amber/70" aria-hidden="true" />
        <input
          ref={inputRef}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          autoFocus={autoFocus}
          enterKeyHint="done"
          placeholder="Dimaag me kya hai? Likh do…"
          aria-label="Brain dump"
          className="h-14 min-w-0 flex-1 bg-transparent text-[16px] text-cream outline-none placeholder:text-muted"
        />
        <button
          type="submit"
          disabled={!value.trim() || adding}
          aria-label="Add karo"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-[2px] bg-amber text-ink transition-opacity hover:bg-amber-hover focus-lamp disabled:opacity-30"
        >
          <ArrowElbowDownLeft size={18} weight="bold" />
        </button>
      </div>
      <p className="px-1 text-[11px] leading-relaxed text-muted">
        Enter dabao. Baad me ek tap se type ya project do — abhi sochna mat.
        {inboxCount > 0 && <span className="ml-1 text-muted">· inbox me {inboxCount}</span>}
      </p>
    </form>
  )
}
