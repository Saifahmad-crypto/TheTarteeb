import { Books, ClockCounterClockwise, FolderSimple, House, Stack, Timer } from '@phosphor-icons/react'
import type { Page } from '../../types'
import { cn } from '../../lib/cn'

const TABS = [
  { key: 'home', label: 'Ghar', Icon: House },
  { key: 'focus', label: 'Focus', Icon: Timer },
  { key: 'later', label: 'Later', Icon: Stack },
  { key: 'projects', label: 'Projects', Icon: FolderSimple },
  { key: 'learning', label: 'Seekhna', Icon: Books },
  { key: 'done', label: 'Done', Icon: ClockCounterClockwise }
] as const

interface BottomNavProps {
  page: Page
  onNavigate: (page: Page) => void
}

export function BottomNav({ page, onNavigate }: BottomNavProps) {
  return (
    <nav
      aria-label="Main navigation"
      className="fixed bottom-0 left-1/2 z-40 w-full max-w-2xl -translate-x-1/2 border-t border-line bg-surface sm:border-x"
    >
      <div className="grid grid-cols-6 pb-[env(safe-area-inset-bottom)]">
        {TABS.map(({ key, label, Icon }) => {
          const active = page === key || (page === 'settings' && key === 'home') || (page === 'week' && key === 'done')
          return (
            <button
              key={key}
              type="button"
              onClick={() => onNavigate(key)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex h-[58px] flex-col items-center justify-center gap-1 transition-colors focus-ring',
                active ? 'text-accent' : 'text-muted hover:text-ink'
              )}
            >
              {active && <span className="absolute inset-x-0 top-0 mx-auto h-[2px] w-8 bg-accent" aria-hidden="true" />}
              <Icon size={20} weight={active ? 'fill' : 'regular'} />
              <span className="text-[9px] tracking-wide">{label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
