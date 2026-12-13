import { useState } from 'react'
import { isDemoMode, storageKey } from '../../lib/demo'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { BellRinging, CaretRight, X } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { formatReminderWhen, reminderBuckets, type ReminderEntry } from './reminders'
import { Card, SectionLabel } from '../../components/ui/Card'

const DISMISS_KEY = storageKey('tarteeb.remindersBannerDismissed')

function EntryRow({ entry, overdue }: { entry: ReminderEntry; overdue: boolean }) {
  const { t } = useTranslation()
  return (
    <li className="flex items-start gap-3 px-4 py-2.5">
      <CaretRight
        size={12}
        className={overdue ? 'mt-1 shrink-0 text-accent-text' : 'mt-1 shrink-0 text-muted'}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate label-text text-ink">{entry.item.title}</p>
        <p className="mt-0.5 label-text uppercase tracking-label text-label">
          {formatReminderWhen(entry.dueAt)}
          {entry.daily ? t('reminders.dailySuffix') : ''}
        </p>
      </div>
    </li>
  )
}

export function RemindersBanner() {
  const { t } = useTranslation()
  const items = useLiveQuery(() => db.items.toArray(), [])
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1'
    } catch {
      return false
    }
  })

  if (dismissed || items === undefined) return null
  const { overdue, today } = reminderBuckets(items)
  if (overdue.length === 0 && today.length === 0) return null

  function dismiss() {
    setDismissed(true)
    try {
      sessionStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // session-only fallback
    }
  }

  // Notifications/reminders are disabled in demo mode.
  if (isDemoMode()) return null

  return (
    <Card className="border-accent/30">
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div className="flex items-center gap-2">
          <BellRinging size={16} className="text-accent-text" />
          <SectionLabel>{t('reminders.bannerSection')}</SectionLabel>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label={t('reminders.dismissBanner')}
          className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-ring"
        >
          <X size={15} />
        </button>
      </div>

      {overdue.length > 0 && (
        <div className="mt-3">
          <p className="px-4 label-text font-semibold uppercase tracking-label text-accent-text">
            {t('reminders.overdue', { count: overdue.length })}
          </p>
          <ul className="mt-1 divide-y divide-line border-y border-line">
            {overdue.slice(0, 4).map((entry) => (
              <EntryRow key={entry.key} entry={entry} overdue />
            ))}
          </ul>
        </div>
      )}

      {today.length > 0 && (
        <div className={overdue.length > 0 ? 'mt-3 pb-2' : 'mt-3 pb-2'}>
          <p className="px-4 label-text font-semibold uppercase tracking-label text-muted">
            {t('reminders.today', { count: today.length })}
          </p>
          <ul className="mt-1 divide-y divide-line border-y border-line">
            {today.slice(0, 4).map((entry) => (
              <EntryRow key={entry.key} entry={entry} overdue={false} />
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}
