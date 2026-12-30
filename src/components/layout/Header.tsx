import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChatCircleDots, GearSix, MagnifyingGlass, Moon, SignIn, Sun, UserCircle } from '@phosphor-icons/react'
import { routeGroupForPage } from '../../modules/registry'
import type { Page } from '../../types'
import { formatHeaderDate } from '../../lib/dates'
import { cn } from '../../lib/cn'
import { useAuth } from '../../hooks/useAuth'
import { useSettings } from '../../hooks/useSettings'
import { AuthModal } from '../auth/AuthModal'
import { SyncStatusPill } from '../ui/SyncStatusPill'

interface HeaderProps {
  page: Page
  onHome: () => void
  onSettings: () => void
  onSearch: () => void
  onPalette?: () => void
}

export function Header({ page, onHome, onSettings, onSearch, onPalette }: HeaderProps) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const { settings, updateSettings } = useSettings()
  const [authOpen, setAuthOpen] = useState(false)
  const isDark =
    settings.theme === 'dark' ||
    (settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches)
  return (
    <>
    <header className="border-b border-line/50 bg-page/90 backdrop-blur-md">
      <div
        className={cn(
          'mx-auto flex max-w-2xl flex-wrap items-end justify-between gap-4 px-5 pb-4 pt-[calc(env(safe-area-inset-top)+20px)]',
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
                className="group -mx-1 -mt-2 inline-flex min-h-11 items-center rounded-md px-1 focus-ring"
              >
                <h1 className="font-display text-[32px] font-bold leading-none tracking-[-0.03em] decoration-accent-text decoration-2 underline-offset-[6px] group-hover:underline group-focus-visible:underline">
                  Tarteeb
                </h1>
              </a>
              <p className="mt-1.5 label-text text-muted">{formatHeaderDate()}</p>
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
                className="group -mx-1 -mt-1 inline-flex min-h-11 items-center rounded-md px-1 focus-ring"
              >
                <span className="label-text font-semibold uppercase tracking-label text-accent-text decoration-accent-text decoration-2 underline-offset-4 group-hover:underline group-focus-visible:underline">
                  Tarteeb
                </span>
              </a>
              <h1 className="font-display text-[1.75rem] font-bold leading-none tracking-[-0.025em] [overflow-wrap:anywhere]">
                {routeGroupForPage(page) === 'plan'
                  ? t('nav.plan')
                  : routeGroupForPage(page) === 'review'
                    ? t('nav.review')
                    : t(`pages.${page}`)}
              </h1>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <SyncStatusPill />
          {onPalette && (
            <button
              type="button"
              onClick={onPalette}
              aria-label={t('palette.title')}
              className="hidden min-h-[44px] items-center rounded-full border border-line bg-surface px-3 label-text text-muted transition-colors hover:border-accent/50 hover:text-accent-text focus-ring min-[900px]:inline-flex"
            >
              Ctrl K
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              const nextTheme = isDark ? 'light' : 'dark'
              const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }
              if (!doc.startViewTransition) {
                void updateSettings({ theme: nextTheme })
                return
              }
              const rect = e.currentTarget.getBoundingClientRect()
              const x = rect.left + rect.width / 2
              const y = rect.top + rect.height / 2
              const endRadius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
              const transition = doc.startViewTransition(() => {
                void updateSettings({ theme: nextTheme })
              })
              void transition.ready.then(() => {
                document.documentElement.animate(
                  { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`] },
                  { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
                )
              })
            }}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line/70 bg-surface text-muted transition-colors hover:border-accent/40 hover:bg-accent-soft hover:text-accent-text focus-ring"
          >
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button
            type="button"
            onClick={() => {
              try {
                localStorage.removeItem('tarteeb.chatUnread')
              } catch {
                // ignore
              }
              window.location.hash = '#/chat'
            }}
            aria-label="Open Chat"
            className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line/70 bg-surface text-muted transition-colors hover:border-accent/40 hover:bg-accent-soft hover:text-accent-text focus-ring"
          >
            <ChatCircleDots size={18} />
            {(() => {
              try {
                return localStorage.getItem('tarteeb.chatUnread') === '1'
              } catch {
                return false
              }
            })() && <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-accent" aria-hidden="true" />}
          </button>
          <button
            type="button"
            id="tarteeb-search-trigger"
            onClick={onSearch}
            aria-label={t('search.open')}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line/70 bg-surface text-muted transition-colors hover:border-accent/40 hover:bg-accent-soft hover:text-accent-text focus-ring"
          >
            <MagnifyingGlass size={18} />
          </button>
          <button
            type="button"
            onClick={() => {
              if (user) {
                window.location.hash = '#/profile'
              } else {
                setAuthOpen(true)
              }
            }}
            aria-label={user ? 'Open Profile' : 'Sign in'}
            className={cn(
              'flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-ring',
              user
                ? 'border-accent bg-accent-soft text-accent-text'
                : 'border-line/70 bg-surface text-muted hover:border-accent/40 hover:bg-accent-soft hover:text-accent-text'
            )}
          >
            {user ? (
              user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-full object-cover"
                />
              ) : (
                <UserCircle size={18} weight="fill" />
              )
            ) : (
              <SignIn size={18} />
            )}
            <span className="hidden sm:inline">{user ? (user.email?.split('@')[0] ?? 'Account') : 'Sign in'}</span>
          </button>
          <button
            type="button"
            onClick={onSettings}
            aria-label={t('nav.settings')}
            className={cn(
              'grid h-11 w-11 shrink-0 place-items-center rounded-full border transition-colors focus-ring',
              page === 'settings'
                ? 'border-accent bg-accent-soft text-accent-text'
                : 'border-line/70 bg-surface text-muted hover:border-accent/40 hover:bg-accent-soft hover:text-accent-text'
            )}
          >
            <GearSix size={19} />
          </button>
        </div>
      </div>
    </header>
    <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </>
  )
}
