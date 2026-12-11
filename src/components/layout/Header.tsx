import { useTranslation } from 'react-i18next'
import { DotsThreeOutline, MagnifyingGlass } from '@phosphor-icons/react'
import type { Page } from '../../types'
import { formatHeaderDate } from '../../lib/dates'
import { cn } from '../../lib/cn'

interface HeaderProps {
  page: Page
  onMore: () => void
  onSearch: () => void
}

const MORE_PAGES: Page[] = ['focus', 'week', 'namaz', 'accounts', 'settings']

export function Header({ page, onMore, onSearch }: HeaderProps) {
  const { t } = useTranslation()
  return (
    <header className="border-b border-line bg-page">
      <div
        className={cn(
          'mx-auto flex max-w-2xl items-end justify-between gap-4 px-5 pb-5 pt-[calc(env(safe-area-inset-top)+24px)]',
          page === 'home' && 'min-[900px]:max-w-[1060px]'
        )}
      >
        <div className="min-w-0">
          {page === 'home' ? (
            <>
              <h1 className="font-display text-[38px] font-bold leading-none tracking-[-0.04em]">Tarteeb</h1>
              <p className="mt-3 text-[13px] text-muted">
                {t('common.tagline')} <span className="mx-1.5 text-line">/</span> {formatHeaderDate()}
              </p>
            </>
          ) : (
            <>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.26em] text-accent">Tarteeb</p>
              <h1 className="font-display text-[32px] font-bold leading-none tracking-[-0.03em]">{t(`pages.${page}`)}</h1>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            id="tarteeb-search-trigger"
            onClick={onSearch}
            aria-label={t('search.open')}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-[2px] border border-line text-muted transition-colors hover:border-accent/40 hover:text-accent focus-ring"
          >
            <MagnifyingGlass size={18} />
          </button>
          <button
            type="button"
            onClick={onMore}
            aria-label={t('nav.morePages')}
            aria-haspopup="dialog"
            className={cn(
              'grid h-10 w-10 shrink-0 place-items-center rounded-[2px] border transition-colors focus-ring',
              MORE_PAGES.includes(page)
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-line text-muted hover:border-accent/40 hover:text-accent'
            )}
          >
            <DotsThreeOutline size={19} weight="fill" />
          </button>
        </div>
      </div>
    </header>
  )
}
