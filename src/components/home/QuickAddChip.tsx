import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { X } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { todayKey, formatShort } from '../../lib/dates'
import { parseQuickAdd, type QuickAddResult } from '../../lib/quickAdd'

/**
 * Live preview chip under the brain-dump input. Re-parses on every keystroke
 * (cheap regex only); the DB is only read for project matching.
 */
export function QuickAddChip({
  text,
  enabled,
  onDismiss
}: {
  text: string
  enabled: boolean
  onDismiss: () => void
}) {
  const result = useLiveQuery(
    async () => {
      if (!enabled || !text.trim()) return null
      const projects = await db.items.where('kind').equals('project').toArray()
      const now = new Date()
      return parseQuickAdd(
        text,
        {
          today: todayKey(),
          minutes: now.getHours() * 60 + now.getMinutes()
        },
        projects.map((project) => ({ id: project.id, title: project.title })),
        'en'
      )
    },
    [text, enabled]
  )

  if (!result) return null

  return <QuickAddChipView result={result} onDismiss={onDismiss} />
}

export function QuickAddChipView({
  result,
  onDismiss
}: {
  result: QuickAddResult
  onDismiss: () => void
}) {
  const { t } = useTranslation()
  const parts: string[] = []
  if (result.dueDate) {
    parts.push(
      result.time
        ? `${formatShort(result.dueDate)}, ${result.time}`
        : formatShort(result.dueDate)
    )
  }
  if (result.recurrence) {
    parts.push(t(result.recurrence.type === 'daily' ? 'quickAdd.repeatsDaily' : 'quickAdd.repeatsWeekly'))
  }
  if (result.projectTitle) {
    parts.push(t('quickAdd.project', { name: result.projectTitle }))
  }

  return (
    <div className="flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent-soft px-2.5 py-1">
      <span className="label-text font-medium text-accent-text">
        {result.dueDate ? t('quickAdd.deadline') : result.recurrence ? t('quickAdd.recurring') : t('quickAdd.projectLabel')}
        {parts.length > 0 ? ` · ${parts.join(' · ')}` : ''}
      </span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={t('quickAdd.dismiss')}
        className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-accent-text/70 transition-colors hover:text-accent-text focus-ring"
      >
        <X size={12} />
      </button>
    </div>
  )
}
