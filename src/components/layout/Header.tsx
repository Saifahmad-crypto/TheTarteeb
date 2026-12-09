import { GearSix } from '@phosphor-icons/react'
import type { Page } from '../../types'
import { PAGE_TITLES } from '../../db/actions'
import { formatHeaderDate } from '../../lib/dates'
import { GeoPattern, Mark } from '../Pattern'
import { cn } from '../../lib/cn'

interface HeaderProps {
  page: Page
  onSettings: () => void
}

export function Header({ page, onSettings }: HeaderProps) {
  return (
    <header className="relative overflow-hidden border-b border-line">
      <GeoPattern className="text-amber/[0.14]" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink via-ink/60 to-transparent" />
      <div className="relative mx-auto flex max-w-2xl items-center justify-between gap-4 px-5 pb-4 pt-[calc(env(safe-area-inset-top)+18px)]">
        <div className="min-w-0">
          {page === 'home' ? (
            <>
              <div className="flex items-center gap-2.5">
                <Mark className="h-5 w-5 text-amber" />
                <h1 className="font-display text-[27px] leading-none">Tarteeb</h1>
              </div>
              <p className="mt-1.5 text-[12px] text-muted">
                tarteeb se sukoon <span className="mx-1 text-line">·</span> {formatHeaderDate()}
              </p>
            </>
          ) : (
            <>
              <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-amber/80">Tarteeb</p>
              <h1 className="mt-0.5 font-display text-[23px] leading-tight">{PAGE_TITLES[page]}</h1>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onSettings}
          aria-label="Settings"
          className={cn(
            'grid h-10 w-10 shrink-0 place-items-center rounded-[2px] border transition-colors focus-lamp',
            page === 'settings'
              ? 'border-amber/50 text-amber'
              : 'border-line text-muted hover:border-amber/40 hover:text-amber'
          )}
        >
          <GearSix size={19} />
        </button>
      </div>
    </header>
  )
}
