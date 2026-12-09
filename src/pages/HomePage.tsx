import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { DownloadSimple, LockSimple } from '@phosphor-icons/react'
import { db } from '../db/db'
import { getMeta } from '../db/actions'
import { exportBackup } from '../lib/backup'
import type { Page } from '../types'
import { BrainDump } from '../components/home/BrainDump'
import { TodaysThree } from '../components/home/TodaysThree'
import { DeadlinesCard } from '../components/home/DeadlinesCard'
import { HabitsCard } from '../components/home/HabitsCard'

const TWO_WEEKS = 14 * 24 * 60 * 60 * 1000

function BackupBanner() {
  const [busy, setBusy] = useState(false)
  const lastBackup = useLiveQuery(() => getMeta('lastBackupAt'), [])
  const firstUse = useLiveQuery(() => getMeta('firstUseAt'), [])
  const itemCount = useLiveQuery(() => db.items.count(), [])
  const since = lastBackup ?? firstUse
  const due = (itemCount ?? 0) > 0 && !!since && Date.now() - new Date(since).getTime() > TWO_WEEKS
  if (!due) return null

  return (
    <div className="flex items-center gap-3 rounded-[2px] border border-accent/35 bg-accent/[0.06] px-3.5 py-3">
      <DownloadSimple size={18} className="shrink-0 text-accent" />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-ink">Backup ka waqt aa gaya</p>
        <p className="mt-0.5 text-[11px] text-muted">Do hafte ho gaye. Ek JSON file bana lo.</p>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          await exportBackup()
          setBusy(false)
        }}
        className="h-8 shrink-0 rounded-[2px] border border-accent/50 px-2.5 text-[11px] uppercase tracking-[0.12em] text-accent transition-colors hover:bg-accent/10 focus-ring disabled:opacity-50"
      >
        {busy ? '…' : 'Export'}
      </button>
    </div>
  )
}

export function LocalNote() {
  return (
    <div className="flex items-start gap-2.5 border-t border-line pt-4">
      <LockSimple size={14} className="mt-0.5 shrink-0 text-success" />
      <p className="text-[11px] leading-relaxed text-muted">
        Data sirf is device me hai. Device badle to Export/Import karna.
      </p>
    </div>
  )
}

export function HomePage({ onNavigate }: { onNavigate: (page: Page) => void }) {
  return (
    <div className="space-y-4">
      <BackupBanner />
      <BrainDump />
      <TodaysThree onNavigate={onNavigate} />
      <div className="grid gap-4 sm:grid-cols-2">
        <DeadlinesCard onNavigate={onNavigate} />
        <HabitsCard />
      </div>
      <LocalNote />
    </div>
  )
}
