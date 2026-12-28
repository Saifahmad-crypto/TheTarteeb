import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Books, CalendarBlank, CheckSquare, FolderSimple, Guitar, MagnifyingGlass, MoonStars, NotePencil, Robot, SquaresFour, X , LockSimple, } from '@phosphor-icons/react'
import { runSearch, splitHighlight, type SearchGroup } from '../../features/search/search'
import { PALETTE_KEYWORDS } from './paletteKeywords'
import { useSettings } from '../../hooks/useSettings'
import { setLanguage } from '../../i18n'
import { exportBackup } from '../../lib/backup'
import { isDemoMode, startDemo } from '../../lib/demo'
import type { Page } from '../../types'
import { cn } from '../../lib/cn'
import { isModuleOn, moduleForPage, type OptionalModuleId } from '../../modules/registry'

type ActionId =
  | 'add-note'
  | 'go-home' | 'go-later' | 'go-projects' | 'go-learning' | 'go-done'
  | 'go-focus' | 'go-namaz' | 'go-academics' | 'go-week' | 'go-consistency' | 'go-timeline' | 'go-insights' | 'go-money' | 'go-ramadan' | 'go-ramadanHistory'
  | 'go-refresh' | 'go-accounts' | 'go-settings' | 'go-apps' | 'go-vault' | 'settings-modules'
  | 'start-focus' | 'evening-review' | 'share-backup' | 'switch-theme' | 'switch-language'
  | 'settings-general' | 'settings-home' | 'settings-focus' | 'settings-prayer'
  | 'settings-academics' | 'settings-reminders' | 'settings-data' | 'settings-privacy' | 'settings-about'
  | 'go-notes' | 'go-weeklyReview' | 'new-note' | 'go-guitar' | 'try-demo'

interface PaletteAction {
  id: ActionId
  labelKey: string
  keywords: string
  run: (ctx: PaletteContext) => void
}

interface PaletteContext {
  onNavigate: (page: Page, options?: { category?: string; edit?: number; section?: string }) => void
  onClose: () => void
  onQuickAdd: () => void
  settings: ReturnType<typeof useSettings>['settings']
  updateSettings: ReturnType<typeof useSettings>['updateSettings']
}

const NAV_ACTIONS: Array<{ id: ActionId; page: Page; labelKey: string }> = [
  { id: 'go-home', page: 'home', labelKey: 'nav.home' },
  { id: 'go-later', page: 'later', labelKey: 'nav.later' },
  { id: 'go-projects', page: 'projects', labelKey: 'nav.projects' },
  { id: 'go-learning', page: 'learning', labelKey: 'nav.learning' },
  { id: 'go-done', page: 'done', labelKey: 'nav.done' },
  { id: 'go-focus', page: 'focus', labelKey: 'nav.focus' },
  { id: 'go-namaz', page: 'namaz', labelKey: 'nav.namaz' },
  { id: 'go-academics', page: 'academics', labelKey: 'nav.academics' },
  { id: 'go-week', page: 'week', labelKey: 'nav.week' },
  { id: 'go-timeline', page: 'timeline', labelKey: 'nav.timeline' },
  { id: 'go-insights', page: 'insights', labelKey: 'nav.insights' },
  { id: 'go-money', page: 'money', labelKey: 'nav.money' },
  { id: 'go-ramadan', page: 'ramadan', labelKey: 'more.ramadan' },
  { id: 'go-ramadanHistory', page: 'ramadanHistory', labelKey: 'more.ramadanHistory' },
  { id: 'go-consistency', page: 'consistency', labelKey: 'more.consistency' },
  { id: 'go-refresh', page: 'refresh', labelKey: 'more.refresh' },
  { id: 'go-accounts', page: 'accounts', labelKey: 'nav.accounts' },
  { id: 'go-settings', page: 'settings', labelKey: 'nav.settings' },
  { id: 'go-apps', page: 'apps', labelKey: 'nav.apps' },
  { id: 'go-vault', page: 'vault', labelKey: 'vault.title' },
  { id: 'go-notes', page: 'notes', labelKey: 'more.notes' },
  { id: 'go-guitar', page: 'guitar', labelKey: 'nav.guitar' },
  { id: 'go-weeklyReview', page: 'weeklyReview', labelKey: 'more.weeklyReview' }
]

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

export function CommandPalette({
  open,
  onClose,
  onNavigate,
  onQuickAdd
}: {
  open: boolean
  onClose: () => void
  onNavigate: (page: Page, options?: { category?: string; edit?: number; section?: string }) => void
  onQuickAdd: () => void
}) {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const systemReducedMotion = useReducedMotion()
  const reduceMotion = systemReducedMotion || settings.reduceMotion
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [active, setActive] = useState(0)
  const [itemGroups, setItemGroups] = useState<Awaited<ReturnType<typeof runSearch>>>([])
  const previousFocus = useRef<Element | null>(null)

  useEffect(() => {
    if (!open) return
    previousFocus.current = document.activeElement
    setQuery('')
    setDebounced('')
    setActive(0)
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20)
    return () => {
      window.clearTimeout(timer)
      if (previousFocus.current instanceof HTMLElement) previousFocus.current.focus()
    }
  }, [open])

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query), 120)
    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    if (!debounced.trim()) {
      setItemGroups([])
      return
    }
    let cancelled = false
    void runSearch(debounced).then((groups) => {
      if (!cancelled) setItemGroups(groups)
    })
    return () => {
      cancelled = true
    }
  }, [debounced])

  const close = useCallback(() => {
    onClose()
  }, [onClose])

  const go = useCallback(
    (page: Page, options?: { category?: string; edit?: number; section?: string }) => {
      close()
      onNavigate(page, options)
    },
    [close, onNavigate]
  )

  const actions = useMemo<PaletteAction[]>(() => {
    const ctx = (): PaletteContext => ({
      onNavigate: go,
      onClose: close,
      onQuickAdd,
      settings,
      updateSettings
    })
    const base: PaletteAction[] = NAV_ACTIONS.filter((entry) => {
      const moduleId = moduleForPage(entry.page)
      return moduleId == null || isModuleOn(settings.modules, moduleId)
    }).map((entry) => ({
      id: entry.id,
      labelKey: entry.labelKey,
      keywords: PALETTE_KEYWORDS[entry.id] ?? '',
      run: () => go(entry.page)
    }))
    const on = (id: OptionalModuleId) => isModuleOn(settings.modules, id)

    if (on('notes')) {
      base.push({
        id: 'new-note',
        labelKey: 'notes.new',
        keywords: PALETTE_KEYWORDS['add-note'] ?? '',
        run: () => go('notes', { category: 'new' })
      })
      base.push({
        id: 'add-note',
        labelKey: 'palette.addNote',
        keywords: PALETTE_KEYWORDS['add-note'],
        run: () => {
          close()
          ctx().onQuickAdd()
        }
      })
    }
    base.push({
      id: 'start-focus',
      labelKey: 'palette.startFocus',
      keywords: PALETTE_KEYWORDS['start-focus'],
      run: () => go('focus')
    })
    if (on('reviews')) {
      base.push({
        id: 'evening-review',
        labelKey: 'palette.eveningReview',
        keywords: PALETTE_KEYWORDS['evening-review'],
        run: () => go('eveningReview')
      })
    }
    if (!isDemoMode()) {
      base.push({
        id: 'share-backup',
        labelKey: 'palette.shareBackup',
        keywords: PALETTE_KEYWORDS['share-backup'],
        run: () => {
          close()
          void exportBackup()
        }
      })
      base.push({
        id: 'try-demo',
        labelKey: 'demo.tryTitle',
        keywords: 'demo sample try explore',
        run: () => {
          close()
          startDemo({ language: settings.language, theme: settings.theme, accentColor: settings.accentColor, fontSize: settings.fontSize })
        }
      })
    }
    base.push({
      id: 'switch-theme',
      labelKey: 'palette.switchTheme',
      keywords: PALETTE_KEYWORDS['switch-theme'],
      run: () => {
        void updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
        close()
      }
    })
    base.push({
      id: 'switch-language',
      labelKey: 'palette.switchLanguage',
      keywords: PALETTE_KEYWORDS['switch-language'],
      run: () => {
        const next = settings.language === 'hinglish' ? 'en' : 'hinglish'
        void updateSettings({ language: next })
        setLanguage(next)
        close()
      }
    })
    for (const sectionId of [
      'modules',
      'general',
      'home',
      'focus',
      'prayer',
      'academics',
      'reminders',
      'data',
      'privacy',
      'about'
    ] as const) {
      if (sectionId === 'prayer' && !on('namaz')) continue
      if (sectionId === 'academics' && !on('academics')) continue
      base.push({
        id: `settings-${sectionId}`,
        labelKey: `settings.sections.${sectionId}.title`,
        keywords: t(`settings.searchKeywords.${sectionId}`),
        run: () => go('settings', { section: sectionId })
      })
    }
    return base
  }, [go, close, onQuickAdd, settings, updateSettings, t])

  const filteredActions = useMemo(() => {
    const needle = debounced.trim().toLowerCase()
    if (!needle) return actions
    return actions.filter((action) => {
      const label = t(action.labelKey).toLowerCase()
      return label.includes(needle) || action.keywords.toLowerCase().includes(needle)
    })
  }, [actions, debounced, t])

  const itemResults = useMemo(
    () => itemGroups.flatMap((group) => group.results.map((result) => ({ group: group.group, result }))),
    [itemGroups]
  )

  const totalRows = filteredActions.length + itemResults.length

  function chooseAction(index: number) {
    if (index < filteredActions.length) {
      filteredActions[index]?.run({
        onNavigate: go,
        onClose: close,
        onQuickAdd,
        settings,
        updateSettings
      })
      return
    }
    const item = itemResults[index - filteredActions.length]
    if (item) {
      close()
      onNavigate(item.result.page, { category: item.result.category, edit: item.result.editId })
    }
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive((value) => (totalRows === 0 ? 0 : (value + 1) % totalRows))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((value) => (totalRows === 0 ? 0 : (value - 1 + totalRows) % totalRows))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      chooseAction(active)
    }
  }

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
    exams: MoonStars,
    vault: LockSimple
  }

  return createPortal(
    <AnimatePresence>
      {open && (
      <motion.div
        key="command-palette"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.15 }}
        className="fixed inset-0 z-[70] bg-overlay"
        onClick={close}
      >
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 20 }}
        transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
        className="mx-auto mt-[10vh] w-[min(92vw,560px)] overflow-hidden rounded-sm border border-line bg-surface shadow-paper"
        role="dialog"
        aria-modal="true"
        aria-label={t('palette.title')}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <MagnifyingGlass size={18} className="shrink-0 text-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded={totalRows > 0}
            aria-controls="palette-listbox"
            aria-activedescendant={totalRows > 0 ? `palette-opt-${active}` : undefined}
            aria-label={t('palette.placeholder')}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActive(0)
            }}
            placeholder={t('palette.placeholder')}
            autoComplete="off"
            className="h-11 min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-placeholder"
          />
          <button
            type="button"
            onClick={close}
            aria-label={t('common.close')}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink focus-ring"
          >
            <X size={16} />
          </button>
        </div>

        <div id="palette-listbox" role="listbox" aria-label={t('palette.results')} className="max-h-[50vh] overflow-y-auto px-2 py-2">
          {filteredActions.length > 0 && (
            <p className="px-2 pb-1 label-text font-semibold uppercase tracking-label text-muted">
              {t('palette.actions')}
            </p>
          )}
          {filteredActions.map((action, index) => {
            const isActive = active === index
            return (
              <button
                key={action.id}
                id={`palette-opt-${index}`}
                type="button"
                role="option"
                aria-selected={isActive}
                onMouseEnter={() => setActive(index)}
                onClick={() => chooseAction(index)}
                className={cn('flex min-h-[44px] w-full items-center gap-2 rounded-[2px] px-2 py-2 text-left label-text focus-ring', isActive ? 'bg-accent-soft text-ink' : 'text-ink hover:bg-surface-2')}
              >
                <span className="min-w-0 flex-1 truncate">{t(action.labelKey)}</span>
              </button>
            )
          })}

          {itemResults.length > 0 && (
            <p className="px-2 pb-1 pt-2 label-text font-semibold uppercase tracking-label text-muted">
              {t('palette.items')}
            </p>
          )}
          {itemResults.map((entry, offset) => {
            const index = filteredActions.length + offset
            const isActive = active === index
            const Icon = GROUP_ICON[entry.group]
            return (
              <button
                key={entry.result.key}
                id={`palette-opt-${index}`}
                type="button"
                role="option"
                aria-selected={isActive}
                onMouseEnter={() => setActive(index)}
                onClick={() => chooseAction(index)}
                className={cn('flex min-h-[44px] w-full items-start gap-2 rounded-[2px] px-2 py-2 text-left transition-colors focus-ring', isActive ? 'bg-accent-soft' : 'hover:bg-surface-2')}
              >
                <Icon size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate label-text text-ink">
                    <Highlighted text={entry.result.title} query={debounced} />
                  </span>
                  {entry.result.secondary && (
                    <span className="mt-0.5 block truncate label-text text-muted">{entry.result.secondary}</span>
                  )}
                </span>
              </button>
            )
          })}

          {totalRows === 0 && debounced.trim() && (
            <p className="px-3 py-6 text-center text-sm text-muted">{t('palette.noResults', { query: debounced.trim() })}</p>
          )}
        </div>
      </motion.div>
      </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}
