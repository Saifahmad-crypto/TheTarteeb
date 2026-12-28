import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { CalendarBlank, Clock, Tray, WarningCircle } from '@phosphor-icons/react'
import { motion, useReducedMotion } from 'framer-motion'
import { db } from '../../db/db'
import { todayKey } from '../../lib/dates'
import { cn } from '../../lib/cn'
import type { Page } from '../../types'

interface TaskSummaryGridProps {
  onNavigate: (page: Page, options?: { category?: string }) => void
}

/**
 * 2×2 pastel summary bento grid matching Screen 1 of the Dribbble Todo List App theme.
 * Displays live task counts from IndexedDB and jumps straight to each view.
 */
export function TaskSummaryGrid({ onNavigate }: TaskSummaryGridProps) {
  const { t } = useTranslation()
  const isReduced = useReducedMotion()
  const today = todayKey()

  const counts = useLiveQuery(async () => {
    const rows = await db.items.toArray()
    const open = rows.filter(
      (item) => !item.done && item.kind !== 'habit' && item.kind !== 'project'
    )
    const todayCount = open.filter(
      (item) => item.scheduledFor === today || item.dueDate === today
    ).length
    const scheduledCount = open.filter(
      (item) => item.scheduledFor != null || item.dueDate != null
    ).length
    const overdueCount = open.filter(
      (item) => item.dueDate != null && item.dueDate < today
    ).length
    return {
      today: todayCount,
      scheduled: scheduledCount,
      all: open.length,
      overdue: overdueCount
    }
  }, [today])

  const tiles = [
    {
      id: 'today',
      label: t('home.summaryGrid.today'),
      count: counts?.today ?? 0,
      tileClass: 'pastel-tile-blue',
      Icon: Clock,
      onClick: () => {
        const target = document.getElementById('todays-three')
        if (target) {
          target.scrollIntoView({ block: 'start', behavior: isReduced ? 'auto' : 'smooth' })
        }
      }
    },
    {
      id: 'scheduled',
      label: t('home.summaryGrid.scheduled'),
      count: counts?.scheduled ?? 0,
      tileClass: 'pastel-tile-yellow',
      Icon: CalendarBlank,
      onClick: () => onNavigate('timeline')
    },
    {
      id: 'all',
      label: t('home.summaryGrid.all'),
      count: counts?.all ?? 0,
      tileClass: 'pastel-tile-mint',
      Icon: Tray,
      onClick: () => onNavigate('later')
    },
    {
      id: 'overdue',
      label: t('home.summaryGrid.overdue'),
      count: counts?.overdue ?? 0,
      tileClass: 'pastel-tile-pink',
      Icon: WarningCircle,
      onClick: () => onNavigate('deadlines')
    }
  ] as const

  return (
    <section aria-label={t('home.summaryGrid.aria')} className="grid grid-cols-2 gap-3">
      {tiles.map(({ id, label, count, tileClass, Icon, onClick }) => (
        <motion.button
          key={id}
          type="button"
          onClick={onClick}
          whileTap={!isReduced ? { scale: 0.97 } : undefined}
          whileHover={!isReduced ? { y: -2 } : undefined}
          aria-label={t('home.summaryGrid.tileAria', { label, count })}
          className={cn(
            'flex min-h-[104px] flex-col justify-between rounded-md p-4 text-left transition-transform focus-ring',
            tileClass
          )}
        >
          <span className="tile-badge grid h-9 w-9 place-items-center rounded-full">
            <Icon size={18} weight="bold" aria-hidden="true" />
          </span>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="min-w-0 truncate text-[0.9375rem] font-medium leading-tight">
              {label}
            </span>
            <span className="shrink-0 text-[1.5rem] font-semibold leading-none tabular-nums">
              {count}
            </span>
          </div>
        </motion.button>
      ))}
    </section>
  )
}
