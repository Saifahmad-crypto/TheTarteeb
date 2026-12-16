import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { Play, Timer } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { useTimer } from '../../hooks/useTimer'
import { useSettings } from '../../hooks/useSettings'
import { isoToDateKey, todayKey } from '../../lib/dates'
import { formatMinutes } from '../../lib/stats'
import type { Page } from '../../types'
import { Card } from '../ui/Card'
import { Button } from '../ui/Button'

export function FocusShortcut({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const { t } = useTranslation()
  const { state, start } = useTimer()
  const { settings } = useSettings()
  const today = todayKey()

  const sessions = useLiveQuery(async () => {
    const rows = await db.sessions.toArray()
    return rows.filter((session) => session.type === 'focus' && isoToDateKey(session.startedAt) === today)
  }, [today]) ?? []

  const minutes = sessions.reduce((sum, session) => sum + session.durationMinutes, 0)
  const focusRunning = state.status === 'running' && state.phase === 'focus'

  function handleStart() {
    if (state.status === 'idle') {
      start({
        phase: 'focus',
        category: settings.categories.includes(state.category)
          ? state.category
          : settings.categories[0] ?? 'Study'
      })
    }
    onNavigate('focus')
  }

  return (
    <Card className="rounded-[3px]">
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-accent-text">
          <Timer size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="label-text font-semibold uppercase tracking-label text-ink">{t('focusShortcut.section')}</p>
          <p className="mt-0.5 label-text text-muted">
            {minutes > 0 && (
              <>
                <span className="font-display text-[0.9375rem] text-ink">{formatMinutes(minutes)}</span> ·{' '}
              </>
            )}
            {focusRunning ? t('focusShortcut.running') : t('focusShortcut.start')}
          </p>
        </div>
        <Button size="sm" onClick={handleStart}>
          <Play size={14} weight="fill" /> {focusRunning ? t('focusShortcut.timer') : t('focusShortcut.startFocus')}
        </Button>
      </div>
    </Card>
  )
}
