import { useTranslation } from 'react-i18next'
import { DotsThreeOutline, MagnifyingGlass } from '@phosphor-icons/react'
import type { Page } from '../../types'
import { formatHeaderDate } from '../../lib/dates'
import { cn } from '../../lib/cn'

interface HeaderProps {
  page: Page
  onHome: () => void
  onMore: () => void
  onSearch: () => void
  onPalette?: () => void
}

const MORE_PAGES: Page[] = ['focus', 'week', 'namaz', 'accounts', 'settings']

export function Header({ page, onHome, onMore, onSearch, onPalette }: HeaderProps) {
  const { t } = useTranslation()
  return (
    <header className="border-b border-line bg-page">
      <div
        className={cn(
          'mx-auto flex max-w-2xl flex-wrap items-end justify-between gap-4 px-5 pb-5 pt-[calc(env(safe-area-inset-top)+24px)]',
          page === 'home' && 'min-[900px]:max-w-[1060px]'
        )}
      >
        <div className="min-w-0 flex-1">
          {page === 'home' ? (
            <>
              <a
                href="#/"
                onClick={(event) => {
                  event.preventDefault()
                  onHome()
                }}
                aria-label={t('header.homeAria')}
                className="group -mx-1 -mt-2 inline-flex min-h-11 items-center rounded-xs px-1 focus-ring"
              >
                <h1 className="font-display text-[38px] font-bold leading-none tracking-[-0.04em] decoration-accent-text decoration-2 underline-offset-[6px] group-hover:underline group-focus-visible:underline">
                  Tarteeb
                </h1>
              </a>
              <p className="mt-2 label-text text-muted">
                {t('common.tagline')} <span className="mx-1.5 text-line">/</span> {formatHeaderDate()}
              </p>
            </>
          ) : (
            <>
              <a
                href="#/"
                onClick={(event) => {
                  event.preventDefault()
                  onHome()
                }}
                aria-label={t('header.homeAria')}
                className="group -mx-1 -mt-1 inline-flex min-h-11 items-center rounded-xs px-1 focus-ring"
              >
                <span className="label-text font-semibold uppercase tracking-label text-accent-text decoration-accent-text decoration-2 underline-offset-4 group-hover:underline group-focus-visible:underline">
                  Tarteeb
                </span>
              </a>
              <h1 className="font-display text-[2rem] font-bold leading-none tracking-[-0.03em] [overflow-wrap:anywhere]">{t(`pages.${page}`)}</h1>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {onPalette && (
            <button
              type="button"
              onClick={onPalette}
              aria-label={t('palette.title')}
              className="hidden min-h-[44px] items-center rounded-full border border-line px-2.5 label-text text-muted transition-colors hover:border-accent/50 hover:text-accent-text focus-ring min-[900px]:inline-flex"
            >
              Ctrl K
            </button>
          )}
          <button
            type="button"
            id="tarteeb-search-trigger"
            onClick={onSearch}
            aria-label={t('search.open')}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xs border border-line text-muted transition-colors hover:border-accent/40 hover:text-accent-text focus-ring"
          >
            <MagnifyingGlass size={18} />
          </button>
          <button
            type="button"
            onClick={onMore}
            aria-label={t('nav.morePages')}
            aria-haspopup="dialog"
            className={cn(
              'grid h-10 w-10 shrink-0 place-items-center rounded-xs border transition-colors focus-ring',
              MORE_PAGES.includes(page)
                ? 'border-accent bg-accent-soft text-accent-text'
                : 'border-line text-muted hover:border-accent/40 hover:text-accent-text'
            )}
          >
            <DotsThreeOutline size={19} weight="fill" />
          </button>
        </div>
      </div>
    </header>
  )
}
