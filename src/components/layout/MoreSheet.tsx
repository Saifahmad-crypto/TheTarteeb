import { useEffect, useRef } from 'react'
import { Books, CalendarDots, GearSix, GraduationCap, Info, MoonStars, SquaresFour, Timer, X } from '@phosphor-icons/react'
import type { Page } from '../../types'
import { cn } from '../../lib/cn'

const MORE_ITEMS: Array<{ page: Page; label: string; hint: string; Icon: typeof Timer }> = [
  { page: 'focus', label: 'Focus', hint: 'Pomodoro timer', Icon: Timer },
  { page: 'week', label: 'Hafta', hint: 'Weekly summary', Icon: CalendarDots },
  { page: 'namaz', label: 'Namaz', hint: 'Panj waqt ka tracker', Icon: MoonStars },
  { page: 'accounts', label: 'Accounts', hint: 'AI tools ka hisaab', Icon: SquaresFour },
  { page: 'academics', label: 'Academics', hint: 'Timetable, attendance, marks', Icon: GraduationCap },
  { page: 'about', label: 'About', hint: 'Privacy aur data', Icon: Info },
  { page: 'settings', label: 'Settings', hint: 'Backup aur preferences', Icon: GearSix }
]

interface MoreSheetProps {
  open: boolean
  page: Page
  onClose: () => void
  onNavigate: (page: Page) => void
}

export function MoreSheet({ open, page, onClose, onNavigate }: MoreSheetProps) {
  const startY = useRef<number | null>(null)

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

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="More">
      <button type="button" aria-label="Band karo" className="absolute inset-0 bg-scrim/40" onClick={onClose} />
      <div
        className="relative z-10 w-full max-w-2xl animate-rise rounded-t-[8px] border border-line bg-surface pb-[calc(env(safe-area-inset-bottom)+16px)] shadow-paper sm:max-w-md sm:rounded-[4px]"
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
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-accent">Tarteeb</p>
            <h2 className="mt-1 font-display text-xl leading-tight">Aur kya kholna hai?</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Band karo"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-ring"
          >
            <X size={18} />
          </button>
        </div>

        <ul className="divide-y divide-line">
          {MORE_ITEMS.map(({ page: target, label, hint, Icon }) => {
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
                      active ? 'border-accent/40 text-accent' : 'border-line text-muted'
                    )}
                  >
                    <Icon size={17} weight={active ? 'fill' : 'regular'} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] text-ink">{label}</span>
                    <span className="mt-0.5 block text-[11px] text-muted">{hint}</span>
                  </span>
                  {active && <span className="text-[10px] uppercase tracking-[0.14em] text-accent">abhi</span>}
                </button>
              </li>
            )
          })}
        </ul>

        <p className="flex items-center gap-1.5 px-5 pt-3 text-[10px] text-muted">
          <Books size={11} /> Bottom bar me roz ke 5 tabs. Baaki sab yahan.
        </p>
      </div>
    </div>
  )
}
