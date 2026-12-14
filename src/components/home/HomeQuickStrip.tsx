import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { ListChecks, MoonStars } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { todayKey } from '../../lib/dates'
import { useNamazDay } from '../../features/namaz/useNamazDay'
import { countdownLabel } from '../../features/namaz/prayer'
import type { Page } from '../../types'
import { useModuleEnabled } from '../../modules/useModules'

/** Two compact shortcuts between the brain dump and the desk scene. */
export function HomeQuickStrip({
  onNavigate,
  onOpenToday
}: {
  onNavigate: (page: Page) => void
  onOpenToday: () => void
}) {
  const { t } = useTranslation()
  const today = todayKey()
  const scheduled = useLiveQuery(async () => {
    const rows = await db.items.where('scheduledFor').equals(today).toArray()
    return rows.filter((item) => !item.done && item.kind !== 'habit' && item.kind !== 'project').length
  }, [today])
  const count = scheduled ?? 0
  const namazOn = useModuleEnabled('namaz')

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('home.quick.groupAria')}>
      <button
        type="button"
        onClick={onOpenToday}
        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-chip-line/30 bg-chip px-3 text-xs font-medium text-accent-text transition-colors hover:border-chip-line/60 hover:bg-accent-soft active:bg-accent/15 focus-ring"
      >
        <ListChecks size={14} aria-hidden="true" />
        <span>{t('home.quick.today', { count })}</span>
      </button>

      {namazOn && <NamazQuickChip onNavigate={onNavigate} />}
    </div>
  )
}

function NamazQuickChip({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const { t } = useTranslation()
  const day = useNamazDay()
  return (
    <button
      type="button"
      onClick={() => onNavigate('namaz')}
      className="inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs text-ink transition-colors hover:border-accent/40 hover:text-accent-text active:bg-surface-2 focus-ring"
    >
      <MoonStars size={14} className="shrink-0 text-accent-text" aria-hidden="true" />
      <span className="truncate">
        {day.next
          ? t('home.quick.next', { prayer: day.next.slot.label, time: countdownLabel(day.next.inMs) })
          : t('home.quick.nextFallback')}
      </span>
    </button>
  )
}
