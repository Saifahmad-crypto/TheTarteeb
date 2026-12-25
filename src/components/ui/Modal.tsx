import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { X } from '@phosphor-icons/react'
import { cn } from '../../lib/cn'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: ReactNode
  className?: string
}

export function Modal({ open, onClose, title, subtitle, children, className }: ModalProps) {
  const { t } = useTranslation()
  const [closing, setClosing] = useState(false)
  const closeTimer = useRef<number | null>(null)
  const wasOpenRef = useRef(false)
  const sheetRef = useRef<HTMLDivElement>(null)
  const touchStartY = useRef<number | null>(null)

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true
      setClosing(false)
      return
    }
    if (!wasOpenRef.current) return
    wasOpenRef.current = false
    // Exit fade (150ms, opacity only); unmount when it finishes.
    const reduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) return
    setClosing(true)
    closeTimer.current = window.setTimeout(() => setClosing(false), 150)
    return () => {
      if (closeTimer.current != null) window.clearTimeout(closeTimer.current)
    }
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

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title} aria-hidden={closing || undefined}>
      <button type="button" aria-label={t('common.close')} className="absolute inset-0 bg-overlay" onClick={onClose} />
      <div
        ref={sheetRef}
        onTouchStart={(event) => {
          // Only from the very top: otherwise this is just scrolling.
          touchStartY.current = sheetRef.current?.scrollTop === 0 ? event.touches[0].clientY : null
        }}
        onTouchEnd={(event) => {
          const start = touchStartY.current
          touchStartY.current = null
          if (start != null && event.changedTouches[0].clientY - start > 100) onClose()
        }}
        className={cn(
          'relative z-10 max-h-[88dvh] w-full overflow-y-auto rounded-t-[8px] border border-line/50 bg-surface/80 backdrop-blur-md shadow-paper sm:max-w-md sm:rounded-[6px]',
          closing && 'modal-closing',
          className
        )}
      >
        <div className="sticky top-0 z-10 flex justify-center bg-surface pt-2 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-line" />
        </div>
        <div className="ui-chrome sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-line/50 bg-surface/80 backdrop-blur-md px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-xl leading-tight">{title}</h2>
            {subtitle && <p className="mt-1 truncate text-xs text-muted">{subtitle}</p>}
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
        <div className="px-5 py-4 pb-[calc(env(safe-area-inset-bottom)+20px)] sm:pb-5">{children}</div>
      </div>
    </div>,
    document.body
  )
}
