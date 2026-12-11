import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { ArrowRight, CalendarDots } from '@phosphor-icons/react'
import { db } from '../../db/db'
import type { Page } from '../../types'
import { Card } from '../ui/Card'

export function WeeklySummaryBanner({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const { t } = useTranslation()
  const isSunday = new Date().getDay() === 0
  const sessions = useLiveQuery(() => db.sessions.count(), [])
  if (!isSunday) return null

  return (
    <Card className="border-accent/35 rounded-[3px]">
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-text">
          <CalendarDots size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-ink">{t('weeklySummary.title')}</p>
          <p className="mt-0.5 text-[11px] text-muted">
            {sessions != null && sessions > 0 ? t('weeklySummary.body') : t('weeklySummary.firstWeek')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('week')}
          className="inline-flex shrink-0 items-center gap-1 text-[12px] text-accent-text transition-colors hover:text-accent-text-hover focus-ring"
        >
          {t('weeklySummary.view')} <ArrowRight size={12} />
        </button>
      </div>
    </Card>
  )
}
