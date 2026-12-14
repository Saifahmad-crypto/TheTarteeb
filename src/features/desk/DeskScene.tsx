import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent
} from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import {
  BookOpen,
  CalendarBlank,
  CalendarCheck,
  CaretDown,
  ChartBar,
  Clock,
  Guitar,
  IdentificationCard,
  Laptop,
  ListChecks,
  MoonStars,
  NotePencil,
  Notebook,
  SpeakerHigh,
  Tag,
  Timer
} from '@phosphor-icons/react'
import deskSvg from '../../assets/tarteeb-desk.svg?raw'
import { db } from '../../db/db'
import { todayKey } from '../../lib/dates'
import { cn } from '../../lib/cn'
import { useTimer } from '../../hooks/useTimer'
import { useNamazDay } from '../namaz/useNamazDay'
import { useRamadan } from '../ramadan/useRamadan'
import { MoonStars as RamadanMoonIcon } from '@phosphor-icons/react'
import { useSyncExternalStore } from 'react'
import { isPlaying, subscribePlaying } from '../refresh/audioStore'
import { DESK_ICONS, deskDestination, deskRootClasses, type DeskIcon } from './desk'
import {
  MODULES,
  OPTIONAL_MODULE_IDS,
  isModuleOn,
  moduleForPage,
  type OptionalModuleId
} from '../../modules/registry'
import { useSettings } from '../../hooks/useSettings'
import { completedSlotsToday } from '../../lib/celebrations'
import type { Page } from '../../types'

interface DeskSceneProps {
  onNavigate: (page: Page, options?: { category?: string }) => void
  labelsVisible: boolean
  onToggleLabels: () => void
}

const HOTSPOT_KEYS: Record<string, { ariaKey: string; labelKey: string }> = {
  '/': { ariaKey: 'desk.hotspots.todayThree', labelKey: 'desk.icons.todayThree' },
  '/deadlines': { ariaKey: 'desk.hotspots.deadlines', labelKey: 'desk.icons.deadlines' },
  '/hafta': { ariaKey: 'desk.hotspots.week', labelKey: 'desk.icons.week' },
  '/seekhna': { ariaKey: 'desk.hotspots.learn', labelKey: 'desk.icons.learn' },
  '/focus?c=guitar': { ariaKey: 'desk.hotspots.guitar', labelKey: 'desk.icons.guitar' },
  '/accounts': { ariaKey: 'desk.hotspots.accounts', labelKey: 'desk.icons.accounts' },
  '/focus': { ariaKey: 'desk.hotspots.focus', labelKey: 'desk.icons.focus' },
  '/later': { ariaKey: 'desk.hotspots.study', labelKey: 'desk.icons.study' },
  '/projects': { ariaKey: 'desk.hotspots.projects', labelKey: 'desk.icons.projects' },
  '/namaz': { ariaKey: 'desk.hotspots.prayer', labelKey: 'desk.icons.namaz' },
  '/refresh': { ariaKey: 'desk.hotspots.refresh', labelKey: 'desk.icons.refresh' }
}

/** Desk route -> owning optional module (Phase 18a), from the registry. */
function moduleForRoute(route: string): OptionalModuleId | null {
  for (const id of OPTIONAL_MODULE_IDS) {
    if (MODULES[id].desk.includes(route)) return id
  }
  const destination = deskDestination(route)
  return destination ? moduleForPage(destination.page) : null
}

const ICONS: Record<string, typeof ListChecks> = {
  '/': ListChecks,
  '/deadlines': CalendarBlank,
  '/hafta': ChartBar,
  '/seekhna': BookOpen,
  '/focus?c=guitar': Guitar,
  '/focus': Timer,
  '/later': Notebook,
  '/projects': Laptop,
  '/namaz': MoonStars,
  '/accounts': IdentificationCard,
  '/refresh': SpeakerHigh,
  '/timeline': Clock,
  '/insights': ChartBar,
  '/money': Tag,
  '/ramadan': RamadanMoonIcon,
  '/notes': NotePencil,
  '/guitar': Guitar,
  '/weeklyReview': CalendarCheck
}

function IconGrid({ onNavigate }: { onNavigate: DeskSceneProps['onNavigate'] }) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const [open, setOpen] = useState(true)
  const entries = DESK_ICONS.filter((entry) => {
    const moduleId = moduleForPage(entry.page)
    return moduleId == null || isModuleOn(settings.modules, moduleId)
  })

  function go(entry: DeskIcon) {
    onNavigate(entry.page, entry.category ? { category: entry.category } : undefined)
  }

  return (
    <div className="ui-chrome min-[900px]:hidden">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between rounded-xs border border-line px-3 py-2 label-text uppercase tracking-label text-label transition-colors hover:text-ink focus-ring"
      >
        <span className="flex items-center gap-1.5">
          <ListChecks size={13} /> {t('desk.destinations')}
        </span>
        <CaretDown size={12} className={cn('transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="mt-2 grid grid-cols-5 gap-1.5">
          {entries.map((entry) => {
            const Icon = ICONS[entry.route] ?? ListChecks
            return (
              <button
                key={entry.route}
                type="button"
                onClick={() => go(entry)}
                aria-label={t('desk.openAria', { label: t(entry.labelKey) })}
                className="flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-xs border border-line px-1 py-2 text-muted transition-colors hover:border-accent/40 hover:text-accent-text focus-ring"
              >
                <Icon size={17} />
                <span className="text-center label-text leading-tight">{t(entry.labelKey)}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function localizeDesk(svg: Element, t: (key: string) => string, playing: boolean) {
  for (const hotspot of svg.querySelectorAll('g.hs[data-route]')) {
    const keys = HOTSPOT_KEYS[hotspot.getAttribute('data-route') ?? '']
    if (!keys) continue
    hotspot.setAttribute('aria-label', t(keys.ariaKey))
    const label = hotspot.querySelector('.tip text')
    if (label) label.textContent = t(keys.labelKey)
  }
  const speaker = svg.querySelector('g.spk')
  if (speaker) speaker.classList.toggle('playing', playing)
}

function DeskArt({ playing }: { playing: boolean }) {
  const { t, i18n } = useTranslation()
  const hostRef = useRef<HTMLDivElement>(null)
  const playingRef = useRef(playing)
  playingRef.current = playing

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const timers: number[] = []
    let cancelled = false

    const trimmed = deskSvg.trimEnd()
    const body = trimmed.endsWith('</svg>') ? trimmed.slice(0, -'</svg>'.length) : trimmed
    const firstComment = body.indexOf('<!--')
    const head = firstComment >= 0 ? body.slice(0, firstComment) : body
    const tail = firstComment >= 0 ? body.slice(firstComment) : ''

    // Paint the room shell first, then add the illustration section by section.
    // Splitting the 16 KB inline SVG keeps the main thread responsive.
    host.innerHTML = head
    const chunks = tail ? tail.split(/(?=<!--)/) : []
    let index = 0

    const pump = () => {
      if (cancelled) return
      const svg = host.querySelector('svg')
      if (!svg || index >= chunks.length) return
      svg.insertAdjacentHTML('beforeend', chunks[index])
      localizeDesk(svg, t, playingRef.current)
      index += 1
      if (index < chunks.length) timers.push(window.setTimeout(pump, 0))
    }
    pump()

    return () => {
      cancelled = true
      timers.forEach((timer) => window.clearTimeout(timer))
    }
  }, [t, i18n.language])

  return <div ref={hostRef} className="h-full w-full [&>svg]:block [&>svg]:h-full [&>svg]:w-full" />
}

export function DeskScene({ onNavigate, labelsVisible, onToggleLabels }: DeskSceneProps) {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const [pendingModule, setPendingModule] = useState<OptionalModuleId | null>(null)
  const sceneRef = useRef<HTMLDivElement>(null)
  const pressRef = useRef<{ timer: number; route: string } | null>(null)
  const suppressClickRef = useRef(false)
  const suppressResetRef = useRef<number | null>(null)
  const [heldRoute, setHeldRoute] = useState<string | null>(null)
  const today = todayKey()
  const playing = useSyncExternalStore(subscribePlaying, isPlaying, () => false)

  // Keep the speaker hotspot's `playing` class in sync once the SVG is mounted.
  useEffect(() => {
    const speaker = sceneRef.current?.querySelector('g.spk')
    speaker?.classList.toggle('playing', playing)
  }, [playing])

  // Phase 16a living desk: root classes follow the data. The SVG file is
  // never edited; today-N is cumulative completed Today's-3 slots and
  // recomputes on load, on every change, and at day change (live query key).
  const { active: ramadanActive } = useRamadan()
  const completedSlots = useLiveQuery(async () => {
    const rows = await db.items.where('scheduledFor').equals(today).toArray()
    return completedSlotsToday(rows, today)
  }, [today]) ?? 0
  const { i18n } = useTranslation()
  useEffect(() => {
    const svg = sceneRef.current?.querySelector('svg')
    if (!svg) return
    for (const stale of ['today-1', 'today-2', 'today-3', 'ramadan']) svg.classList.remove(stale)
    for (const cls of deskRootClasses({ completedSlots, ramadanActive })) svg.classList.add(cls)
  }, [completedSlots, ramadanActive, i18n.language])

  // Phase 18a: dim off-module hotspots and mark them in label text + aria.
  useEffect(() => {
    const root = sceneRef.current
    if (!root) return
    const apply = () => {
      for (const hotspot of Array.from(root.querySelectorAll('.hs[data-route]'))) {
        const route = hotspot.getAttribute('data-route') ?? ''
        const moduleId = moduleForRoute(route)
        const off = moduleId != null && !isModuleOn(settings.modules, moduleId)
        hotspot.classList.toggle('module-off', off)
        if (off && moduleId) {
          const base = hotspot.getAttribute('aria-label') ?? t(MODULES[moduleId].labelKey)
          if (!base.includes(`(${t('modules.offMarker')})`)) {
            hotspot.setAttribute('aria-label', `${base} (${t('modules.offMarker')})`)
          }
          const tip = hotspot.querySelector('.tip text')
          if (tip && !tip.textContent?.includes(`(${t('modules.offMarker')})`)) {
            tip.textContent = `${tip.textContent ?? t(MODULES[moduleId].labelKey)} (${t('modules.offMarker')})`
          }
        }
      }
    }
    apply()
    const observer = new MutationObserver(apply)
    const svg = root.querySelector('svg')
    if (svg) observer.observe(svg, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [settings.modules, t])

  const todayThree = useLiveQuery(async () => {
    const rows = await db.items.where('scheduledFor').equals(today).toArray()
    return rows.filter((item) => !item.done && item.kind !== 'habit' && item.kind !== 'project').length
  }, [today]) ?? 0

  const dueDeadlines = useLiveQuery(async () => {
    const rows = await db.items.toArray()
    return rows.filter(
      (item) => item.kind === 'deadline' && !item.done && item.dueDate != null && item.dueDate <= today
    ).length
  }, [today]) ?? 0

  const { state } = useTimer()
  const focusRunning = state.status === 'running' && state.phase === 'focus'
  const namazDay = useNamazDay()
  const prayerSoon = namazDay.next != null && namazDay.next.inMs > 0 && namazDay.next.inMs <= 15 * 60_000

  // Keep the long-press label on exactly one hotspot without touching the SVG source.
  useEffect(() => {
    const root = sceneRef.current
    if (!root) return
    root.querySelectorAll('.hs.desk-label-on').forEach((element) => element.classList.remove('desk-label-on'))
    if (!heldRoute) return
    const target = Array.from(root.querySelectorAll('.hs')).find(
      (element) => element.getAttribute('data-route') === heldRoute
    )
    target?.classList.add('desk-label-on')
  }, [heldRoute])

  useEffect(() => {
    const press = pressRef.current
    const suppressReset = suppressResetRef.current
    return () => {
      if (press) window.clearTimeout(press.timer)
      if (suppressReset) window.clearTimeout(suppressReset)
    }
  }, [])

  function clearPress() {
    if (pressRef.current) {
      window.clearTimeout(pressRef.current.timer)
      pressRef.current = null
    }
  }

  function activate(route: string) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      if (suppressResetRef.current) {
        window.clearTimeout(suppressResetRef.current)
        suppressResetRef.current = null
      }
      return
    }
    const destination = deskDestination(route)
    if (!destination) return
    const moduleId = moduleForRoute(route)
    if (moduleId && !isModuleOn(settings.modules, moduleId)) {
      setPendingModule(moduleId)
      return
    }
    setHeldRoute(null)
    onNavigate(destination.page, destination.category ? { category: destination.category } : undefined)
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'mouse') return
    suppressClickRef.current = false
    const hotspot = (event.target as Element).closest('.hs')
    const route = hotspot?.getAttribute('data-route')
    if (!route) return
    clearPress()
    pressRef.current = {
      route,
      timer: window.setTimeout(() => {
        suppressClickRef.current = true
        suppressResetRef.current = window.setTimeout(() => {
          suppressClickRef.current = false
          suppressResetRef.current = null
        }, 800)
        setHeldRoute(route)
      }, 450)
    }
  }

  function onPointerEnd() {
    clearPress()
  }

  function onClick(event: ReactMouseEvent<HTMLDivElement>) {
    const hotspot = (event.target as Element).closest('.hs')
    const route = hotspot?.getAttribute('data-route')
    if (!route) {
      setHeldRoute(null)
      return
    }
    activate(route)
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Enter' && event.key !== ' ') return
    const target = event.target as Element
    if (!target.classList?.contains('hs')) return
    const route = target.getAttribute('data-route')
    if (!route) return
    event.preventDefault()
    activate(route)
  }

  return (
    <div className="space-y-2">
      <div
        ref={sceneRef}
        role="group"
        aria-label={t('desk.sceneAria')}
        className={cn('desk-scene ui-chrome relative mx-auto w-full overflow-hidden rounded-lg border border-scene-line bg-surface', labelsVisible && 'desk-labels-on')}
        style={{
          maxWidth: 'min(var(--scene-max-width), calc(var(--scene-max-height) * 0.75))',
          maxHeight: 'var(--scene-max-height)',
          aspectRatio: '3 / 4'
        }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerEnd}
        onPointerLeave={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClick={onClick}
        onKeyDown={onKeyDown}
        onContextMenu={(event) => event.preventDefault()}
        onDragStart={(event) => event.preventDefault()}
      >
        <DeskArt playing={playing} />

        {/* Live overlays. They never capture pointer events. */}
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {focusRunning && <div className="desk-lamp-glow absolute" />}

          {prayerSoon && <span className="desk-prayer-dot absolute" />}

          {todayThree > 0 && (
            <span className="desk-badge absolute" style={{ left: '37%', top: '8.5%' }} aria-hidden="true">
              {todayThree}
            </span>
          )}

          {dueDeadlines > 0 && (
            <span className="desk-badge absolute" style={{ left: '51.5%', top: '35.8%' }} aria-hidden="true">
              {dueDeadlines}
            </span>
          )}

        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggleLabels}
          aria-pressed={labelsVisible}
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-xs border px-2.5 label-text transition-colors focus-ring',
            labelsVisible
              ? 'border-accent/50 bg-accent-soft text-accent-text'
              : 'border-line text-muted hover:border-accent/40 hover:text-ink'
          )}
        >
          <Tag size={12} /> {t(labelsVisible ? 'desk.labelsHide' : 'desk.labelsShow')}
        </button>
        <span className="label-text text-muted">{t('desk.hint')}</span>
      </div>

      <IconGrid onNavigate={onNavigate} />

      {pendingModule &&
        createPortal(
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label={t('modules.ask.title', { module: t(MODULES[pendingModule].labelKey) })}
        >
          <button
            type="button"
            aria-label={t('modules.notNow')}
            className="absolute inset-0 bg-overlay"
            onClick={() => setPendingModule(null)}
          />
          <div className="ui-chrome relative z-10 w-full max-w-md rounded-t-[8px] border border-line bg-surface px-5 py-5 pb-[calc(env(safe-area-inset-bottom)+20px)] shadow-paper sm:rounded-[4px]">
            <h2 className="font-display text-xl leading-tight">
              {t('modules.ask.title', { module: t(MODULES[pendingModule].labelKey) })}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t('modules.ask.body')}</p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                className="focus-ring inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[2px] bg-accent px-4 text-sm font-medium text-on-accent transition-opacity hover:opacity-90"
                onClick={() => {
                  void updateSettings({
                    modules: {
                      ...settings.modules,
                      enabled: { ...settings.modules.enabled, [pendingModule]: true }
                    }
                  })
                  setPendingModule(null)
                }}
              >
                {t('modules.ask.turnOn')}
              </button>
              <button
                type="button"
                className="focus-ring inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[2px] border border-line px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-2"
                onClick={() => setPendingModule(null)}
              >
                {t('modules.notNow')}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}
