import { GearSix } from '@phosphor-icons/react'
import type { Page } from '../../types'
import { PAGE_TITLES } from '../../db/actions'
import { formatHeaderDate } from '../../lib/dates'
import { cn } from '../../lib/cn'

interface HeaderProps {
  page: Page
  onSettings: () => void
}

export function Header({ page, onSettings }: HeaderProps) {
  return (
    <header className="border-b border-line bg-page">
      <div className="mx-auto flex max-w-2xl items-end justify-between gap-4 px-5 pb-5 pt-[calc(env(safe-area-inset-top)+24px)]">
        <div className="min-w-0">
          {page === 'home' ? (
            <>
              <h1 className="font-display text-[38px] font-bold leading-none tracking-[-0.04em]">Tarteeb</h1>
              <p className="mt-3 text-[13px] text-muted">
                tarteeb se sukoon <span className="mx-1.5 text-line">/</span> {formatHeaderDate()}
              </p>
            </>
          ) : (
            <>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.26em] text-accent">Tarteeb</p>
              <h1 className="font-display text-[32px] font-bold leading-none tracking-[-0.03em]">{PAGE_TITLES[page]}</h1>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onSettings}
          aria-label="Settings"
          className={cn(
            'grid h-10 w-10 shrink-0 place-items-center rounded-[2px] border transition-colors focus-ring',
            page === 'settings'
              ? 'border-accent bg-accent-soft text-accent'
              : 'border-line text-muted hover:border-accent/40 hover:text-accent'
          )}
        >
          <GearSix size={19} />
        </button>
      </div>
    </header>
  )
}
