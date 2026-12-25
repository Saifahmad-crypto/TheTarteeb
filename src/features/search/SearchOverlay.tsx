import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import {
  Books,
  CalendarBlank,
  CheckSquare,
  Exam,
  FolderSimple,
  Guitar,
  MagnifyingGlass,
  NotePencil,
  Robot,
  SquaresFour,
  X
, LockSimple, } from '@phosphor-icons/react'
import type { Page } from '../../types'
import { cn } from '../../lib/cn'
import {
  runSearch,
  SEARCH_GROUP_ORDER,
  splitHighlight,
  type SearchGroup,
  type SearchGroupResult,
  type SearchResult
} from './search'
import { VoiceInputButton } from '../../components/home/VoiceInputButton'

const GROUP_ICON: Record<SearchGroup, typeof CheckSquare> = {
  tasks: CheckSquare,
  deadlines: CalendarBlank,
  projects: FolderSimple,
  learning: Books,
  done: NotePencil,
  subjects: SquaresFour,
  assessments: NotePencil,
  accounts: Robot,
  syllabus: Books,
  notes: NotePencil,
  guitar: Guitar,
  exams: Exam,
  vault: LockSimple
}

interface SearchOverlayProps {
  open: boolean
  origin: HTMLElement | null
  onClose: () => void
  onNavigate: (page: Page, options?: { category?: string; edit?: number }) => void
}

function Highlighted({ text, query }: { text: string; query: string }) {
  const parts = splitHighlight(text, query)
  if (!parts) return <>{text}</>
  return (
    <>
      {parts.before}
      <mark className="rounded-[2px] bg-accent/15 px-0.5 text-ink">{parts.match}</mark>
      {parts.after}
    </>
  )
}

export function SearchOverlay({ open, onClose, onNavigate }: SearchOverlayProps) {
  const { t } = useTranslation()
  const inputId = useId()
  const listId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [recent, setRecent] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('tarteeb.recentSearches')
      const parsed = raw ? (JSON.parse(raw) as unknown) : []
      return Array.isArray(parsed)
        ? parsed.filter((value): value is string => typeof value === 'string').slice(0, 5)
        : []
    } catch {
      return []
    }
  })

  const [groupFilter, setGroupFilter] = useState<SearchGroup | null>(null)

  function remember(value: string) {
    const clean = value.trim()
    if (!clean) return
    setRecent((current) => {
      const next = [clean, ...current.filter((entry) => entry !== clean)].slice(0, 5)
      try {
        localStorage.setItem('tarteeb.recentSearches', JSON.stringify(next))
      } catch {
        // Best effort; the chips just won't persist.
      }
      return next
    })
  }
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [groups, setGroups] = useState<SearchGroupResult[]>([])
  const [expanded, setExpanded] = useState<Set<SearchGroup>>(new Set())
  const [active, setActive] = useState(0)
  const [searching, setSearching] = useState(false)
  const [searchExpanded, setSearchExpanded] = useState(false)
  const originRect = useRef<DOMRect | null>(null)

  useEffect(() => {
    if (!open) return
    setQuery('')
    setDebounced('')
    setGroups([])
    setExpanded(new Set())
    setActive(0)
    setSearchExpanded(origin === null)
    originRect.current = (origin as unknown as HTMLElement | null)?.getBoundingClientRect() ?? null
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.clearTimeout(timer)
      document.body.style.overflow = previous
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => setDebounced(query), 150)
    return () => window.clearTimeout(timer)
  }, [query, open])

  useEffect(() => {
    let cancelled = false
    if (!debounced.trim()) {
      setGroups([])
      setSearching(false)
      return
    }
    setSearching(true)
    void runSearch(debounced)
      .then((next) => {
        if (cancelled) return
        setGroups(next)
        setActive(0)
        setSearching(false)
      })
      .catch(() => {
        if (cancelled) return
        setGroups([])
        setSearching(false)
      })
    return () => {
      cancelled = true
    }
  }, [debounced])

  const visible = useMemo(
    () =>
      (groupFilter ? groups.filter((entry) => entry.group === groupFilter) : groups).flatMap((entry) =>
        entry.results.slice(0, expanded.has(entry.group) ? entry.results.length : 10).map((result) => result)
      ),
    [groups, expanded, groupFilter]
  )

  const indexByKey = useMemo(() => {
    const map = new Map<string, number>()
    visible.forEach((result, index) => map.set(result.key, index))
    return map
  }, [visible])

  const activeId = visible.length > 0 ? `${listId}-option-${active}` : undefined

  function choose(result: SearchResult) {
    onClose()
    onNavigate(result.page, { category: result.category, edit: result.editId })
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((current) => (visible.length === 0 ? 0 : (current + 1) % visible.length))
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((current) => (visible.length === 0 ? 0 : (current - 1 + visible.length) % visible.length))
      return
    }
    if (event.key === 'Enter' && visible[active]) {
      event.preventDefault()
      remember(query)
      choose(visible[active])
    }
  }

  if (!open) return null

  const totals = groups.reduce((sum, entry) => sum + entry.results.length, 0)
  const collapsed = !searchExpanded && originRect.current != null

  return createPortal(
    <div
      className="fixed inset-0 z-[60] bg-page sm:bg-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={t('search.title')}
      onKeyDown={onKeyDown}
    >
      <div
        className={cn(
          'flex h-full flex-col transition-all duration-300 ease-out overflow-hidden pointer-events-auto',
          collapsed
            ? 'absolute rounded-full border border-line bg-surface z-[61]'
            : 'sm:mx-auto sm:mt-[8vh] sm:h-auto sm:max-h-[78vh] sm:w-full sm:max-w-xl sm:overflow-hidden sm:rounded-[6px] sm:border sm:border-line sm:bg-surface sm:shadow-paper'
        )}
        style={
          collapsed && originRect.current
            ? {
                left: originRect.current.left,
                top: originRect.current.top,
                width: originRect.current.width,
                height: originRect.current.height
              }
            : undefined
        }
      >
        <div
          className={cn(
            'flex items-center gap-2 border-b border-line bg-surface px-4 pb-3',
            collapsed ? 'pt-2 sm:pt-2' : 'pt-[calc(env(safe-area-inset-top)+16px)] sm:pt-4'
          )}
        >
          <MagnifyingGlass size={18} className="shrink-0 text-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            id={inputId}
            type="search"
            role="combobox"
            aria-expanded={visible.length > 0}
            aria-controls={listId}
            aria-activedescendant={activeId}
            aria-label={t('search.placeholder')}
            aria-autocomplete="list"
            value={query}
            onChange={(event) => { setSearchExpanded(true); setQuery(event.target.value) }}
            onFocus={() => setSearchExpanded(true)}
            onKeyDown={onKeyDown}
            placeholder={t('search.placeholder')}
            autoComplete="off"
            enterKeyHint="search"
            className="h-11 min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-placeholder"
          />
          {!collapsed && (
            <VoiceInputButton
              onTranscript={(text) =>
                setQuery((previous) => (previous ? `${previous} ${text}` : text))
              }
            />
          )}
          {!collapsed && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t('search.close')}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-ring"
            >
              <X size={18} />
            </button>
          )}
        </div>
        {!collapsed && query.trim() === '' && (
          <div className="border-b border-line bg-surface px-4 py-2">
            <p className="label-text text-muted">{t('search.hint')}</p>
            {recent.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {recent.map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setQuery(value)}
                    className="focus-ring min-h-[44px] max-w-full truncate rounded-full border border-line px-3 label-text text-muted transition-colors hover:text-ink"
                  >
                    {value}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-2 py-3 sm:px-3">
          {!debounced.trim() && (
            <div className="px-3 py-10 text-center">
              <MagnifyingGlass size={26} className="mx-auto text-muted/70" aria-hidden="true" />
              <p className="mt-3 text-sm text-ink">{t('search.emptyTitle')}</p>
              <p className="mt-1 label-text leading-relaxed text-muted">{t('search.emptyBody')}</p>
            </div>
          )}

          {debounced.trim() && !searching && totals === 0 && (
            <div className="px-3 py-10 text-center">
              <p className="text-sm text-ink">{t('search.noResults', { query: debounced.trim() })}</p>
              <p className="mt-1 label-text text-muted">{t('search.noResultsHint')}</p>
            </div>
          )}

          {totals > 0 && (
            <div id={listId} role="listbox" aria-label={t('search.resultsLabel')} className="space-y-3">
              {groups.length > 1 && (
            <div
              className="flex flex-wrap gap-1.5 border-b border-line bg-surface px-4 py-1.5"
              role="group"
              aria-label={t('search.filterLabel')}
            >
              <button
                type="button"
                aria-pressed={groupFilter === null}
                onClick={() => setGroupFilter(null)}
                className={`focus-ring min-h-[44px] rounded-full border px-3 label-text transition-colors ${groupFilter === null ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-muted hover:text-ink'}`}
              >
                {t('search.filterAll')}
              </button>
              {groups.map((entry) => (
                <button
                  key={entry.group}
                  type="button"
                  aria-pressed={groupFilter === entry.group}
                  onClick={() => setGroupFilter(entry.group)}
                  className={`focus-ring min-h-[44px] rounded-full border px-3 label-text transition-colors ${groupFilter === entry.group ? 'border-accent bg-accent-soft text-accent-text' : 'border-line text-muted hover:text-ink'}`}
                >
                  {t(`search.groups.${entry.group}`)}
                </button>
              ))}
            </div>
          )}
          {groups.map((entry) => {
                const Icon = GROUP_ICON[entry.group]
                const isExpanded = expanded.has(entry.group)
                const shown = entry.results.slice(0, isExpanded ? entry.results.length : 10)
                const hidden = entry.results.length - shown.length
                return (
                  <div key={entry.group}>
                    <p className="px-3 pb-1 label-text font-semibold uppercase tracking-label text-muted">
                      {t(`search.groups.${entry.group}`)}
                    </p>
                    <ul>
                      {shown.map((result) => {
                        const index = indexByKey.get(result.key) ?? 0
                        return (
                          <li key={result.key}>
                            <button
                              type="button"
                              id={`${listId}-option-${index}`}
                              role="option"
                              aria-selected={index === active}
                              onMouseEnter={() => setActive(index)}
                              onClick={() => choose(result)}
                              className={cn(
                                'flex w-full items-start gap-3 rounded-[2px] px-3 py-2.5 text-left transition-colors focus-ring',
                                index === active ? 'bg-accent-soft' : 'hover:bg-surface-2'
                              )}
                            >
                              <Icon size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
                              <span className="min-w-0 flex-1">
                                <span className="selectable block truncate label-text text-ink">
                                  <Highlighted text={result.title} query={debounced} />
                                </span>
                                {result.secondary && (
                                  <span className="selectable mt-0.5 block truncate label-text text-muted">
                                    <Highlighted text={result.secondary} query={debounced} />
                                  </span>
                                )}
                              </span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                    {hidden > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpanded((current) => {
                            const next = new Set(current)
                            next.add(entry.group)
                            return next
                          })
                        }
                        className="ml-3 mt-1 rounded-[2px] px-2 py-1 label-text text-accent-text hover:bg-accent-soft focus-ring"
                      >
                        {t('search.showMore', { count: hidden })}
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}

export const SEARCH_GROUP_LABEL_KEYS = SEARCH_GROUP_ORDER.map((group) => `search.groups.${group}`)
