import { useTranslation } from 'react-i18next'
import { CalendarCheck, CalendarBlank, House, SquaresFour, Timer } from '@phosphor-icons/react'
import { motion, useReducedMotion } from 'framer-motion'
import type { Page } from '../../types'
import { cn } from '../../lib/cn'
import {
  NAV_GROUP_IDS,
  NAV_GROUP_HOME,
  NAV_GROUP_LABEL_KEYS,
  routeGroupForPage,
  type NavGroupId
} from '../../modules/registry'

const GROUP_ICONS: Record<NavGroupId, typeof House> = {
  home: House,
  plan: CalendarBlank,
  focus: Timer,
  review: CalendarCheck,
  apps: SquaresFour
}

interface BottomNavProps {
  page: Page
  onNavigate: (page: Page, options?: { category?: string }) => void
  reduceMotion?: boolean
}

/**
 * Five-item navigation. On mobile it is a floating glass pill anchored
 * above the safe-area. On screens at least 900px wide it becomes a
 * floating glass sidebar inset from the left/top/bottom edges — pinned
 * from the viewport by margins on all sides, never flush to an edge.
 * The active item comes from the registry's single route-to-group map.
 */
export function BottomNav({ page, onNavigate, reduceMotion = false }: BottomNavProps) {
  const { t } = useTranslation()
  const systemReducedMotion = useReducedMotion()
  const isReduced = systemReducedMotion || reduceMotion
  const activeGroup = routeGroupForPage(page)
  return (
    <nav
      aria-label={t('nav.mainNavigation')}
      className={cn(
        'fixed bottom-3 inset-x-3 z-40',
        'rounded-full border border-line/50 bg-surface/80 backdrop-blur-md shadow-soft p-1',
        'min-[900px]:inset-x-auto min-[900px]:bottom-auto min-[900px]:left-3 min-[900px]:top-1/2 min-[900px]:-translate-y-1/2 min-[900px]:w-[72px]',
        'min-[900px]:rounded-full min-[900px]:p-1.5'
      )}
    >
      <div className="grid grid-cols-5 pb-[env(safe-area-inset-bottom)] min-[900px]:flex min-[900px]:flex-col min-[900px]:pb-0 gap-0.5">
        {NAV_GROUP_IDS.map((group) => {
          const Icon = GROUP_ICONS[group]
          const active = activeGroup === group
          return (
            <motion.button
              key={group}
              type="button"
              onClick={() => onNavigate(NAV_GROUP_HOME[group])}
              whileTap={!isReduced ? { scale: 0.92 } : undefined}
              whileHover={!isReduced && !active ? { scale: 0.96 } : undefined}
              aria-current={active ? 'page' : undefined}
              aria-label={t(NAV_GROUP_LABEL_KEYS[group])}
              className={cn(
                'relative flex h-[52px] flex-col items-center justify-center gap-1 px-0.5 transition-colors focus-ring min-[900px]:h-16',
                active ? 'text-accent-text' : 'text-muted hover:text-ink'
              )}
            >
              <span
                className={cn(
                  'absolute inset-x-0 top-1 mx-auto h-[2px] w-8 rounded-full bg-accent',
                  'min-[900px]:inset-y-0 min-[900px]:left-1 min-[900px]:right-auto min-[900px]:top-auto min-[900px]:mx-0 min-[900px]:h-full min-[900px]:w-[4px] min-[900px]:rounded-r-full',
                  !active && 'opacity-0'
                )}
                aria-hidden="true"
              />
              <Icon size={20} weight={active ? 'fill' : 'regular'} aria-hidden="true" />
              <span className={cn('max-w-full truncate text-xs leading-tight', active ? 'font-semibold' : 'font-medium')}>
                {t(NAV_GROUP_LABEL_KEYS[group])}
              </span>
            </motion.button>
          )
        })}
      </div>
    </nav>
  )
}
