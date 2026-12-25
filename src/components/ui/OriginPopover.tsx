import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '../../lib/cn'

interface OriginPopoverProps {
  open: boolean
  origin: HTMLElement | null
  onClose: () => void
  children: ReactNode
}

/**
 * Origin-aware popover: anchored to the element that opened it, with an arrow
 * pointing back at the trigger. Flips above/below the trigger based on
 * available viewport space so it never gets cut off at the screen edge.
 */
export function OriginPopover({ open, origin, onClose, children }: OriginPopoverProps) {
  const contentRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ x: number; y: number; arrowX: number; place: 'top' | 'bottom' } | null>(null)

  // Compute the anchor position whenever the popover opens or the trigger moves.
  useEffect(() => {
    if (!open || !origin) {
      setPos(null)
      return
    }
    const or = origin.getBoundingClientRect()
    const cr = contentRef.current?.getBoundingClientRect()
    const ch = cr?.height ?? 240
    const cw = cr?.width ?? 200
    const place = or.bottom + ch + 8 > window.innerHeight ? 'top' : 'bottom'
    let x = or.left + or.width / 2 - cw / 2
    x = Math.min(Math.max(x, 8), window.innerWidth - cw - 8)
    const y = place === 'bottom' ? or.bottom + 8 : or.top - ch - 8
    const arrowX = or.left + or.width / 2 - x - 6
    setPos({ x, y, arrowX: Math.max(6, Math.min(arrowX, cw - 18)), place })
  }, [open, origin])

  // Dismiss when tapping outside the popover.
  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (contentRef.current && !contentRef.current.contains(event.target as Node)) onClose()
    }
    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [open, onClose])

  if (!open || !pos) return null

  return createPortal(
    <div
      onPointerDown={(event) => event.stopPropagation()}
      className="fixed z-[60] pointer-events-none top-0 left-0 w-full h-full"
    >
      <div
        ref={contentRef}
        className={cn(
          'pointer-events-auto w-64 max-h-[60vh] overflow-y-auto bg-surface/70 backdrop-blur-md border border-line/40 rounded-[6px] shadow-soft',
          'absolute'
        )}
        style={{ left: pos.x, top: pos.y }}
      >
        {/* Arrow pointing back at the trigger. */}
        <span
          className="absolute w-3 h-3 bg-surface/70 border-t border-l border-line/40 rotate-45 shadow-sm"
          style={{
            top: pos.place === 'bottom' ? -6 : 'auto',
            bottom: pos.place === 'top' ? -6 : 'auto',
            left: pos.arrowX
          }}
        />
        {children}
      </div>
    </div>,
    document.body
  )
}
