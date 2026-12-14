import { useEffect, useRef, type ReactNode } from 'react'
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
 */
export function SegmentedShell({ segments, activeId, onSelect, children }: SegmentedShellProps) {
  const { t } = useTranslation()
  const scrollBySegment = useRef<Record<string, number>>({})
  const activeRef = useRef(activeId)
  activeRef.current = activeId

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
  }, [activeId])

  return (
    <div>
      <div
        role="tablist"
        aria-label={t('nav.mainNavigation')}
        className="no-scrollbar -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 pb-1"
      >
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
                'focus-ring inline-flex min-h-[44px] shrink-0 items-center rounded-full border px-3.5 text-sm transition-colors',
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
