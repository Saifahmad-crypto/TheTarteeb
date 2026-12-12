import { useTranslation } from 'react-i18next'
import { Books, ClockCounterClockwise, FolderSimple, House, Stack } from '@phosphor-icons/react'
import type { Page } from '../../types'
import { cn } from '../../lib/cn'

const TABS = [
  { key: 'home', Icon: House },
  { key: 'later', Icon: Stack },
  { key: 'projects', Icon: FolderSimple },
  { key: 'learning', Icon: Books },
  { key: 'done', Icon: ClockCounterClockwise }
] as const

interface BottomNavProps {
  page: Page
  onNavigate: (page: Page) => void
}

export function BottomNav({ page, onNavigate }: BottomNavProps) {
  const { t } = useTranslation()
  return (
    <nav
      aria-label={t('nav.mainNavigation')}
      className="fixed bottom-0 left-1/2 z-40 w-full max-w-2xl -translate-x-1/2 border-t border-line bg-surface sm:border-x"
    >
      <div className="grid grid-cols-5 pb-[env(safe-area-inset-bottom)]">
        {TABS.map(({ key, Icon }) => {
          const active = page === key || (page === 'week' && key === 'done')
          return (
            <button
              key={key}
              type="button"
              onClick={() => onNavigate(key)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex h-[58px] flex-col items-center justify-center gap-1 px-0.5 transition-colors focus-ring',
                active ? 'text-accent-text' : 'text-muted hover:text-ink'
              )}
            >
              {active && <span className="absolute inset-x-0 top-0 mx-auto h-[2px] w-8 bg-accent" aria-hidden="true" />}
              <Icon size={20} weight={active ? 'fill' : 'regular'} />
              <span className={cn('max-w-full truncate text-xs leading-tight', active ? 'font-semibold' : 'font-medium')}>{t(`nav.${key}`)}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
