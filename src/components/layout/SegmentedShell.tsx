import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '../../lib/cn'
import type { ShellSegment } from '../../modules/registry'

interface SegmentedShellProps {
  segments: ShellSegment[]
  activeId: string | null
  onSelect: (segment: ShellSegment) => void
  children: ReactNode
}

/**
 * Horizontally scrollable segmented shell (Phase 18b). Segment switches use
 * history replace (handled by the caller) and each segment keeps its own
 * scroll position while the shell stays mounted.
 *
 * Tab pill glide: a pill slides from the previously active tab to the newly
 * active one so segment changes feel continuous instead of abrupt.
 */
export function SegmentedShell({ segments, activeId, onSelect, children }: SegmentedShellProps) {
  const { t } = useTranslation()
  const scrollBySegment = useRef<Record<string, number>>({})
  const activeRef = useRef(activeId)
  activeRef.current = activeId
  const listRef = useRef<HTMLDivElement>(null)
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null)

  const measurePill = () => {
    if (!listRef.current) return
    const btn = listRef.current.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
    if (!btn) return
    const br = btn.getBoundingClientRect()
    const lr = listRef.current.getBoundingClientRect()
    setPill({ left: br.left - lr.left, width: br.width })
  }

  useEffect(() => {
    const onScroll = () => {
      const id = activeRef.current
      if (id) scrollBySegment.current[id] = window.scrollY
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!activeId) return
    const saved = scrollBySegment.current[activeId]
    if (saved != null && Math.abs(window.scrollY - saved) > 4) {
      window.scrollTo(0, saved)
    }
    // Only on segment change.
    measurePill()
  }, [activeId])

  // Measure on mount too so the pill opens in the right place.
  useEffect(() => {
    measurePill()
    // Re-measure when the tab list resizes (e.g. rotation).
    const ro = new ResizeObserver(measurePill)
    ro.observe(listRef.current!)
    return () => ro.disconnect()
  }, [])

  return (
    <div>
      <div
        ref={listRef}
        role="tablist"
        aria-label={t('nav.mainNavigation')}
        className="no-scrollbar -mx-4 mb-4 relative flex gap-1.5 overflow-x-auto px-4 pb-1"
      >
        {pill && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 z-0 h-[44px] -translate-y-1/2 rounded-full bg-accent-soft transition-all duration-300 ease-out"
            style={{ left: pill.left, width: pill.width }}
          />
        )}
        {segments.map((segment) => {
          const active = segment.id === activeId
          return (
            <button
              key={segment.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelect(segment)}
              className={cn(
                'relative z-10 focus-ring inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-full border px-3.5 text-sm transition-colors duration-300 ease-out',
                active
                  ? 'border-accent bg-accent-soft font-semibold text-accent-text'
                  : 'border-line text-muted hover:border-accent/40 hover:text-ink'
              )}
            >
              {t(segment.labelKey)}
            </button>
          )
        })}
      </div>
      {children}
    </div>
  )
}

export function segmentIdForPage(segments: ShellSegment[], page: string, category: string | null): string | null {
  if (page === 'refresh') {
    const tab = category === 'breaks' || category === 'metronome' ? category : 'sounds'
    return tab
  }
  return segments.find((segment) => segment.page === page)?.id ?? null
}
