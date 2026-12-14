import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Moon, X } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { getEveningReviewTime, getMeta, setMeta } from '../../db/actions'
import { todayKey } from '../../lib/dates'
import type { Page } from '../../types'
import { Card } from '../ui/Card'

export function EveningReviewCard({
  onNavigate
}: {
  onNavigate: (page: Page, options?: { category?: string }) => void
}) {
  const { t } = useTranslation()
  const today = todayKey()
  const [snoozed, setSnoozed] = useState(false)

  const review = useLiveQuery(() => db.eveningReviews.where('date').equals(today).first(), [
    today
  ])
  const reviewTime = useLiveQuery(() => getEveningReviewTime(), [])
  const snoozedAt = useLiveQuery(() => getMeta('eveningReviewSnoozedAt'), [])
  const snoozedToday =
    snoozed ||
    (!!snoozedAt && new Date(snoozedAt).toISOString().slice(0, 10) === today)

  const reviewDone = review?.done ?? false
  const now = new Date()
  const reviewTimeValue = reviewTime ?? '21:00'
  const [hour, minute] = reviewTimeValue.split(':').map(Number)
  const dueTime = new Date()
  dueTime.setHours(hour ?? 21, minute ?? 0, 0, 0)
  const isDue = now >= dueTime && !reviewDone && !snoozedToday

  if (!isDue) return null

  return (
    <Card className="rounded-xs border border-accent/35 bg-accent/[0.06] px-3.5 py-3">
      <div className="flex items-start gap-3">
        <Moon size={18} className="mt-0.5 shrink-0 text-accent-text" />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-ink">{t('home.eveningReview.title')}</p>
          <p className="mt-0.5 label-text text-muted">
            {t('home.eveningReview.body', { time: reviewTime })}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => onNavigate('eveningReview')}
            aria-label={t('home.eveningReview.open')}
            className="grid h-10 w-10 place-items-center rounded-full border border-accent bg-accent text-on-accent transition-colors hover:bg-accent-hover active:bg-accent-pressed focus-ring"
          >
            <ArrowRight size={14} weight="bold" />
          </button>
          <button
            type="button"
            aria-label={t('home.eveningReview.snooze')}
            onClick={() => {
              setSnoozed(true)
              void setMeta('eveningReviewSnoozedAt', new Date().toISOString())
            }}
            className="grid h-10 w-10 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-ring"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </Card>
  )
}
