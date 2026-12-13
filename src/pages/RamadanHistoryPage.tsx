import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { MoonStars } from '@phosphor-icons/react'
import { db } from '../db/db'
import type { Page } from '../types'
import { Card, SectionLabel } from '../components/ui/Card'
import { Button } from '../components/ui/Button'

export function RamadanHistoryPage({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const { t } = useTranslation()
  const seasons = useLiveQuery(() => db.ramadanSeasons.toArray(), []) ?? []
  const past = [...seasons].sort((a, b) => (a.start < b.start ? 1 : -1))

  return (
    <div className="space-y-4">
      <SectionLabel>{t('ramadan.history')}</SectionLabel>
      <h1 className="font-display text-[1.625rem] leading-tight text-ink">{t('ramadan.historyTitle')}</h1>
      {past.length === 0 ? (
        <Card className="px-4 py-4">
          <p className="flex items-center gap-2 text-sm text-muted">
            <MoonStars size={16} aria-hidden="true" /> {t('ramadan.historyEmpty')}
          </p>
        </Card>
      ) : (
        past.map((season) => (
          <Card key={season.id} className="px-4 py-4">
            <h2 className="font-display text-lg leading-tight text-ink">
              Ramadan {season.id} · {season.start}
              {season.eidDate ? ` → ${season.eidDate}` : ''}
            </h2>
            {season.summary ? (
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {t('ramadan.fasts')}: {season.summary.fasts} · {t('ramadan.qaza')}: {season.summary.qazaAtEnd} ·{' '}
                {t('ramadan.pagesReadTotal')}: {season.summary.pagesRead} · {t('ramadan.juzGrid')}: {season.summary.juzTicked} ·{' '}
                {t('ramadan.nightsMarked')}: {season.summary.nightsMarked} · {t('ramadan.sadaqahCount')}: {season.summary.sadaqah}
              </p>
            ) : (
              <p className="mt-2 label-text text-muted">{t('ramadan.historyEmpty')}</p>
            )}
          </Card>
        ))
      )}
      <Button variant="ghost" className="min-h-[44px]" onClick={() => onNavigate('ramadan')}>
        {t('ramadan.backToRamadan')}
      </Button>
    </div>
  )
}
