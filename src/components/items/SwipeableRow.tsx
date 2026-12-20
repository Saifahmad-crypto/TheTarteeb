import { useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, Clock } from '@phosphor-icons/react'
import { isVerticalScroll, swipeAction, swipeProgress } from '../../lib/swipe'
import { useSettings } from '../../hooks/useSettings'
import { cn } from '../../lib/cn'

interface SwipeableRowProps {
  children: ReactNode
  /** Right swipe action. */
  onComplete?: () => void
  /** Left swipe action ("Add to Today" / "Remove from Today"). */
  onSecondary?: () => void
  secondaryLabel?: string
  disabled?: boolean
}

/**
 * Pointer-events swipe wrapper. `touch-action: pan-y` keeps vertical
 * scrolling native; once the horizontal drag wins, the row tracks it.
 * Every swipe action is also available as a visible button elsewhere.
 */
export function SwipeableRow({
  children,
  onComplete,
  onSecondary,
  secondaryLabel,
  disabled = false
}: SwipeableRowProps) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const reduceMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const [dx, setDx] = useState(0)
  const startRef = useRef<{ x: number; y: number; time: number; locked: boolean } | null>(null)
  const widthRef = useRef(0)
  const rowRef = useRef<HTMLDivElement>(null)

  function vibrate() {
    if (!settings.swipe.haptics) return
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(10)
    }
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (disabled) return
    startRef.current = { x: event.clientX, y: event.clientY, time: performance.now(), locked: false }
    widthRef.current = rowRef.current?.offsetWidth ?? 0
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const start = startRef.current
    if (!start || disabled) return
    const deltaX = event.clientX - start.x
    const deltaY = event.clientY - start.y
    if (!start.locked) {
      if (Math.abs(deltaX) < 8 && Math.abs(deltaY) < 8) return
      if (isVerticalScroll(deltaX, deltaY)) {
        startRef.current = null
        return
      }
      start.locked = true
    }
    setDx(deltaX)
  }

  function finish() {
    const start = startRef.current
    startRef.current = null
    const width = widthRef.current
    const finalDx = dx
    const duration = start ? performance.now() - start.time : 0
    setDx(0)
    if (disabled || !start || !start.locked) return
    const action = swipeAction({ dx: finalDx, dy: 0, durationMs: duration, width })
    if (action === 'complete' && onComplete) {
      vibrate()
      onComplete()
    } else if (action === 'secondary' && onSecondary) {
      vibrate()
      onSecondary()
    }
  }

  const progress = swipeProgress(dx, widthRef.current || 360)
  const showRight = progress > 0.05
  const showLeft = progress < -0.05

  return (
    <div ref={rowRef} className="relative" style={{ touchAction: 'pan-y' }}>
      <div
        className="pointer-events-none absolute inset-y-0 left-0 flex w-full items-center justify-start gap-1.5 px-4"
        aria-hidden="true"
      >
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2 py-1 label-text font-medium transition-opacity',
            showRight ? 'bg-accent text-on-accent opacity-100' : 'bg-accent text-on-accent opacity-0'
          )}
        >
          <Check size={12} weight="bold" /> {t('swipe.complete')}
        </span>
      </div>
      <div
        className="pointer-events-none absolute inset-y-0 right-0 flex w-full items-center justify-end gap-1.5 px-4"
        aria-hidden="true"
      >
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2 py-1 label-text font-medium transition-opacity',
            showLeft ? 'bg-surface-2 text-ink opacity-100' : 'bg-surface-2 text-ink opacity-0'
          )}
        >
          <Clock size={12} /> {secondaryLabel ?? t('swipe.today')}
        </span>
      </div>

      <div
        className={cn('relative', !reduceMotion && (dx !== 0 ? '' : 'transition-transform duration-fast ease-out'))}
        style={{ transform: dx !== 0 ? `translateX(${dx}px)` : undefined }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finish}
        onPointerCancel={finish}
      >
        {children}
      </div>
    </div>
  )
}
