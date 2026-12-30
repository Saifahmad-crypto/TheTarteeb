import { useTranslation } from 'react-i18next'
import { CalendarCheck, CalendarBlank, House, SquaresFour, Timer } from '@phosphor-icons/react'
import { motion, useReducedMotion } from 'framer-motion'
import type { Page } from '../../types'
import { cn } from '../../lib/cn'
import { useTimer } from '../../hooks/useTimer'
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
}

/**
 * Five-item bar (Phase 18b). On screens at least 900px wide the same bar
 * becomes a left rail. The active item comes from the registry's single
 * route-to-group map.
 */
export function BottomNav({ page, onNavigate }: BottomNavProps) {
  const { t } = useTranslation()
  const { state: timerState } = useTimer()
  const isReduced = useReducedMotion()
  const activeGroup = routeGroupForPage(page)
  if (page === 'focus' && timerState.status === 'running') return null
  return (
    <nav
      aria-label={t('nav.mainNavigation')}
      className="fixed bottom-0 left-1/2 z-40 w-full max-w-2xl -translate-x-1/2 border-t border-line bg-surface min-[900px]:left-0 min-[900px]:top-0 min-[900px]:h-full min-[900px]:w-[76px] min-[900px]:max-w-none min-[900px]:translate-x-0 min-[900px]:border-r min-[900px]:border-t-0 sm:border-x min-[900px]:border-x-0"
    >
      <div className="grid grid-cols-5 pb-[env(safe-area-inset-bottom)] min-[900px]:flex min-[900px]:flex-col min-[900px]:pb-0 min-[900px]:pt-4">
        {NAV_GROUP_IDS.map((group) => {
          const Icon = GROUP_ICONS[group]
          const active = activeGroup === group
          return (
            <motion.button
              key={group}
              type="button"
              onClick={() => onNavigate(NAV_GROUP_HOME[group])}
              whileTap={!isReduced ? { scale: 0.9 } : undefined}
              aria-current={active ? 'page' : undefined}
              aria-label={t(NAV_GROUP_LABEL_KEYS[group])}
              className={cn(
                'relative flex h-[58px] flex-col items-center justify-center gap-1 px-0.5 transition-colors focus-ring min-[900px]:h-16',
                active ? 'text-accent-text' : 'text-muted hover:text-ink'
              )}
            >
              <span className="relative grid h-7 w-12 place-items-center rounded-full">
                {active && (
                  <motion.span
                    layoutId="nav-glass-lens"
                    transition={isReduced ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 30 }}
                    className="absolute inset-0 rounded-full border border-accent/25 bg-accent-soft/80 backdrop-blur-md shadow-sm"
                  />
                )}
                <Icon size={20} weight={active ? 'fill' : 'regular'} aria-hidden="true" className="relative z-10" />
              </span>
              <span className={cn('max-w-full truncate text-xs leading-tight', active ? 'font-semibold' : 'font-medium')}>
                {t(NAV_GROUP_LABEL_KEYS[group])}
              </span>
              {active && (
                <motion.span
                  layoutId="nav-light-track"
                  transition={isReduced ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 30 }}
                  className="mt-0.5 h-0.5 w-5 rounded-full bg-accent shadow-[0_0_8px_rgb(var(--accent))]"
                />
              )}
            </motion.button>
          )
        })}
      </div>
    </nav>
  )
}
