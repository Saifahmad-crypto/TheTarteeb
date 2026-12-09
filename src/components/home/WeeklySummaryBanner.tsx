import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, CalendarDots } from '@phosphor-icons/react'
import { db } from '../../db/db'
import type { Page } from '../../types'
import { Card } from '../ui/Card'

export function WeeklySummaryBanner({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const isSunday = new Date().getDay() === 0
  const sessions = useLiveQuery(() => db.sessions.count(), [])
  if (!isSunday) return null

  return (
    <Card className="border-accent/35 rounded-[3px]">
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
          <CalendarDots size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-ink">Hafte ka summary ready hai</p>
          <p className="mt-0.5 text-[11px] text-muted">
            {sessions != null && sessions > 0 ? 'Focus, done kaam aur streaks ek jagah.' : 'Pehla hafta — dekho kya bana.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('week')}
          className="inline-flex shrink-0 items-center gap-1 text-[12px] text-accent transition-colors hover:text-accent-hover focus-ring"
        >
          Dekho <ArrowRight size={12} />
        </button>
      </div>
    </Card>
  )
}
