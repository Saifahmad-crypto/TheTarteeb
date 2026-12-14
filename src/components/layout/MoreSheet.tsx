import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Books, CalendarCheck, CalendarDots, CalendarBlank, ChartBar, Clock, GearSix, GraduationCap, Info, MoonStars, Notebook, SpeakerHigh, SquaresFour, Timer, Wallet, X } from '@phosphor-icons/react'
import type { Page } from '../../types'
import { cn } from '../../lib/cn'
import { isModuleOn, moduleForPage } from '../../modules/registry'
import { useSettings } from '../../hooks/useSettings'

const MORE_ITEMS: Array<{ page: Page; Icon: typeof Timer }> = [
  { page: 'focus', Icon: Timer },
  { page: 'week', Icon: CalendarDots },
  { page: 'timeline', Icon: CalendarBlank },
  { page: 'namaz', Icon: MoonStars },
  { page: 'consistency', Icon: Clock },
  { page: 'refresh', Icon: SpeakerHigh },
  { page: 'insights', Icon: ChartBar },
  { page: 'money', Icon: Wallet },
  { page: 'ramadan', Icon: MoonStars },
  { page: 'ramadanHistory', Icon: MoonStars },
  { page: 'eveningReview', Icon: MoonStars },
  { page: 'notes', Icon: Notebook },
  { page: 'weeklyReview', Icon: CalendarCheck },
  { page: 'accounts', Icon: SquaresFour },
  { page: 'academics', Icon: GraduationCap },
  { page: 'about', Icon: Info },
  { page: 'settings', Icon: GearSix }
]

interface MoreSheetProps {
  open: boolean
  page: Page
  onClose: () => void
  onNavigate: (page: Page) => void
}

export function MoreSheet({ open, page, onClose, onNavigate }: MoreSheetProps) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const items = MORE_ITEMS.filter(({ page: target }) => {
    const moduleId = moduleForPage(target)
    return moduleId == null || isModuleOn(settings.modules, moduleId)
  })
  const startY = useRef<number | null>(null)
  const [closing, setClosing] = useState(false)
  const wasOpenRef = useRef(false)

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true
      setClosing(false)
      return
    }
    if (!wasOpenRef.current) return
    wasOpenRef.current = false
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return
    setClosing(true)
    const id = window.setTimeout(() => setClosing(false), 150)
    return () => window.clearTimeout(id)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open && !closing) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={t('more.dialogLabel')} aria-hidden={closing || undefined}>
      <button type="button" aria-label={t('common.close')} className="absolute inset-0 bg-overlay" onClick={onClose} />
      <div
        className={cn(
          'ui-chrome relative z-10 flex max-h-[85dvh] w-full max-w-2xl animate-rise flex-col rounded-t-[8px] border border-line bg-surface pb-[calc(env(safe-area-inset-bottom)+16px)] shadow-paper sm:max-w-md sm:rounded-[4px]',
          closing && 'modal-closing'
        )}
        onTouchStart={(event) => {
          startY.current = event.touches[0]?.clientY ?? null
        }}
        onTouchEnd={(event) => {
          const end = event.changedTouches[0]?.clientY
          if (startY.current != null && end != null && end - startY.current > 80) onClose()
          startY.current = null
        }}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <p className="label-text font-semibold uppercase tracking-label text-accent-text">Tarteeb</p>
            <h2 className="mt-1 font-display text-xl leading-tight">{t('more.title')}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-ring"
          >
            <X size={18} />
          </button>
        </div>

        <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
          {items.map(({ page: target, Icon }) => {
            const active = page === target
            return (
              <li key={target}>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate(target)
                    onClose()
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors focus-ring',
                    active ? 'bg-accent-soft/60' : 'hover:bg-surface-2'
                  )}
                >
                  <span
                    className={cn(
                      'grid h-9 w-9 shrink-0 place-items-center rounded-full border',
                      active ? 'border-accent/40 text-accent-text' : 'border-line text-muted'
                    )}
                  >
                    <Icon size={17} weight={active ? 'fill' : 'regular'} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-ink">{t(`more.${target}`)}</span>
                    <span className="mt-0.5 block label-text text-muted">{t(`more.${target}Hint`)}</span>
                  </span>
                  {active && <span className="label-text uppercase tracking-label text-accent-text">{t('more.active')}</span>}
                </button>
              </li>
            )
          })}
        </ul>

        <p className="flex items-center gap-1.5 px-5 pt-3 label-text text-muted">
          <Books size={11} /> {t('more.footer')}
        </p>
      </div>
    </div>
  )
}
