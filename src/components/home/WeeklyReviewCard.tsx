import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { CalendarCheck } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { useSettings } from '../../hooks/useSettings'
import { reviewCardVisible } from '../../lib/weeklyReview'
import type { Page } from '../../types'
import { Button } from '../ui/Button'
import { Card, SectionLabel } from '../ui/Card'

/** Home card shown only inside the review window (scheduled day/time until Tuesday end-of-day, or until completed). */
export function WeeklyReviewCard({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const completed = useLiveQuery(
    async () => {
      const rows = await db.weeklyReviews.toArray()
      return new Set(rows.filter((r) => r.completedAt !== null).map((r) => r.weekStart))
    },
    []
  )
  if (!completed) return null
  if (!reviewCardVisible(new Date(), settings.weeklyReview, settings.weekStartsOn, completed)) return null

  return (
    <Card className="relative overflow-hidden rounded-[6px] border-accent/35">
      <span className="absolute inset-y-0 left-0 w-[3px] bg-accent" aria-hidden="true" />
      <div className="px-4 pb-4 pt-4">
        <SectionLabel>{t('weeklyReview.cardTitle')}</SectionLabel>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">{t('weeklyReview.cardBody')}</p>
        <Button className="mt-3" onClick={() => onNavigate('weeklyReview')}>
          <CalendarCheck size={16} /> {t('weeklyReview.cardButton')}
        </Button>
      </div>
    </Card>
  )
}
