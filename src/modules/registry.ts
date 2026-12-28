import type { Icon } from '@phosphor-icons/react'
import {
  CalendarCheck,
  ChartBar,
  GraduationCap,
  Guitar,
  MoonStars,
  Notebook,
  SquaresFour,
  Wallet
} from '@phosphor-icons/react'
import type { ModulesSettings, Page } from '../types'

/**
 * Central module registry (Phase 18a).
 *
 * This file is the single source of truth for what belongs to which optional
 * module. Everything that renders or runs an optional feature must ask the
 * helpers here instead of hard-coding page names. Switching a module off hides
 * its surfaces and stops its jobs; it never deletes stored data.
 */

export const OPTIONAL_MODULE_IDS = [
  'academics',
  'namaz',
  'ramadan',
  'money',
  'guitar',
  'notes',
  'accounts',
  'insights',
  'reviews'
] as const

export type OptionalModuleId = (typeof OPTIONAL_MODULE_IDS)[number]

export type PresetId = 'minimal' | 'student' | 'everything' | 'paper'

/** Pages that always exist, regardless of the module settings. */
export const CORE_PAGES = [
  'home',
  'focus',
  'week',
  'later',
  'projects',
  'learning',
  'done',
  'settings',
  'backup',
  'about',
  'timeline',
  'refresh',
  'whatsnew',
  'habit',
  'apps',
  'deadlines',
  'vault'
] as const satisfies readonly Page[]

export type CorePage = (typeof CORE_PAGES)[number]

export interface ModuleDefinition {
  id: OptionalModuleId
  labelKey: string
  descriptionKey: string
  icon: Icon
  /** Modules that must be on for this module to work. */
  dependencies: OptionalModuleId[]
  /** Routes (Page values) owned by the module. */
  routes: Page[]
  /** More-menu destinations owned by the module. */
  more: Page[]
  /** Command-palette action ids owned by the module. */
  palette: string[]
  /** Search result sources, used by the registry-consistency test. */
  search: string[]
  /** Home cards / chips owned by the module. */
  home: string[]
  /** Timeline layers owned by the module. */
  timeline: string[]
  /** Month-calendar indicators owned by the module. */
  calendar: string[]
  /** Week (Hafta) sections. */
  week: string[]
  /** Insights / Consistency sections. */
  insights: string[]
  /** Heatmap metric ids. */
  heatmap: string[]
  /** Evening / weekly review steps. */
  reviews: string[]
  /** Share-card options. */
  share: string[]
  /** Settings sections. */
  settings: string[]
  /** Reminder / notification families. */
  reminders: string[]
  /** App-icon badge contributions. */
  badge: string[]
  /** Background jobs. */
  jobs: string[]
  /** Desk-scene hotspot routes. */
  desk: string[]
  /** Name of the lazy-loaded chunk (for docs and the consistency test). */
  chunk: string
}

export const MODULES: Record<OptionalModuleId, ModuleDefinition> = {
  academics: {
    id: 'academics',
    labelKey: 'modules.academics.label',
    descriptionKey: 'modules.academics.description',
    icon: GraduationCap,
    dependencies: [],
    routes: ['academics'],
    more: ['academics'],
    palette: ['go-academics'],
    search: ['subjects', 'chapters', 'assessments', 'exams'],
    home: ['nextExam', 'aajKiClasses'],
    timeline: ['classes'],
    calendar: ['classes'],
    week: ['classes'],
    insights: ['attendance'],
    heatmap: ['attendance'],
    reviews: [],
    share: [],
    settings: ['academics'],
    reminders: ['classReminders'],
    badge: ['classReminders'],
    jobs: ['classReminders'],
    desk: [],
    chunk: 'AcademicsPage'
  },
  namaz: {
    id: 'namaz',
    labelKey: 'modules.namaz.label',
    descriptionKey: 'modules.namaz.description',
    icon: MoonStars,
    dependencies: [],
    routes: ['namaz'],
    more: ['namaz'],
    palette: ['go-namaz'],
    search: [],
    home: ['namazAaj', 'homeQuickNextPrayer'],
    timeline: ['prayers'],
    calendar: ['prayers'],
    week: ['prayers'],
    insights: ['prayers'],
    heatmap: ['prayers'],
    reviews: ['eveningPrayerLine'],
    share: ['prayerLine'],
    settings: ['prayer'],
    reminders: ['prayerTimes'],
    badge: ['prayers'],
    jobs: ['prayerTimes'],
    desk: ['/namaz'],
    chunk: 'NamazPage'
  },
  ramadan: {
    id: 'ramadan',
    labelKey: 'modules.ramadan.label',
    descriptionKey: 'modules.ramadan.description',
    icon: MoonStars,
    dependencies: ['namaz'],
    routes: ['ramadan', 'ramadanHistory'],
    more: ['ramadan', 'ramadanHistory'],
    palette: ['go-ramadan', 'go-ramadanHistory'],
    search: [],
    home: ['ramadan'],
    timeline: ['ramadan'],
    calendar: ['ramadan'],
    week: [],
    insights: [],
    heatmap: [],
    reviews: [],
    share: [],
    settings: ['ramadan'],
    reminders: [],
    badge: [],
    jobs: ['ramadanAutoMode'],
    desk: [],
    chunk: 'RamadanPage'
  },
  money: {
    id: 'money',
    labelKey: 'modules.money.label',
    descriptionKey: 'modules.money.description',
    icon: Wallet,
    dependencies: [],
    routes: ['money'],
    more: ['money'],
    palette: ['go-money'],
    search: [],
    home: [],
    timeline: [],
    calendar: [],
    week: [],
    insights: [],
    heatmap: [],
    reviews: [],
    share: [],
    settings: ['money'],
    reminders: [],
    badge: [],
    jobs: ['moneyRepeatEntries'],
    desk: [],
    chunk: 'MoneyPage'
  },
  guitar: {
    id: 'guitar',
    labelKey: 'modules.guitar.label',
    descriptionKey: 'modules.guitar.description',
    icon: Guitar,
    dependencies: [],
    routes: ['guitar'],
    more: [],
    palette: ['go-guitar'],
    search: [],
    home: ['guitar'],
    timeline: [],
    calendar: [],
    week: [],
    insights: [],
    heatmap: ['guitar'],
    reviews: [],
    share: ['guitarMinutes'],
    settings: [],
    reminders: [],
    badge: [],
    jobs: [],
    desk: ['/focus?c=guitar', '/guitar'],
    chunk: 'GuitarPage'
  },
  notes: {
    id: 'notes',
    labelKey: 'modules.notes.label',
    descriptionKey: 'modules.notes.description',
    icon: Notebook,
    dependencies: [],
    routes: ['notes'],
    more: ['notes'],
    palette: ['go-notes', 'new-note', 'add-note'],
    search: ['notes'],
    home: ['noteButton'],
    timeline: [],
    calendar: [],
    week: [],
    insights: [],
    heatmap: [],
    reviews: [],
    share: [],
    settings: [],
    reminders: [],
    badge: [],
    jobs: [],
    desk: ['/notes'],
    chunk: 'NotesPage'
  },
  accounts: {
    id: 'accounts',
    labelKey: 'modules.accounts.label',
    descriptionKey: 'modules.accounts.description',
    icon: SquaresFour,
    dependencies: [],
    routes: ['accounts'],
    more: ['accounts'],
    palette: ['go-accounts'],
    search: ['accounts'],
    home: [],
    timeline: [],
    calendar: [],
    week: [],
    insights: [],
    heatmap: [],
    reviews: [],
    share: [],
    settings: [],
    reminders: [],
    badge: [],
    jobs: [],
    desk: ['/accounts'],
    chunk: 'AccountsPage'
  },
  insights: {
    id: 'insights',
    labelKey: 'modules.insights.label',
    descriptionKey: 'modules.insights.description',
    icon: ChartBar,
    dependencies: [],
    routes: ['insights', 'consistency'],
    more: ['consistency', 'insights'],
    palette: ['go-insights', 'go-consistency'],
    search: [],
    home: [],
    timeline: [],
    calendar: [],
    week: ['insights'],
    insights: ['insights', 'consistency'],
    heatmap: [],
    reviews: [],
    share: [],
    settings: ['insights'],
    reminders: [],
    badge: [],
    jobs: [],
    desk: ['/timeline', '/insights'],
    chunk: 'InsightsPage'
  },
  reviews: {
    id: 'reviews',
    labelKey: 'modules.reviews.label',
    descriptionKey: 'modules.reviews.description',
    icon: CalendarCheck,
    dependencies: [],
    routes: ['eveningReview', 'weeklyReview'],
    more: ['eveningReview', 'weeklyReview'],
    palette: ['evening-review', 'go-weeklyReview'],
    search: [],
    home: ['eveningReview', 'weeklyReview'],
    timeline: [],
    calendar: [],
    week: ['weeklyReview'],
    insights: [],
    heatmap: [],
    reviews: ['evening', 'weekly'],
    share: ['reviewSummary'],
    settings: ['weeklyReview'],
    reminders: ['eveningReview'],
    badge: ['eveningReview'],
    jobs: ['eveningReview'],
    desk: ['/weeklyReview'],
    chunk: 'WeeklyReviewPage'
  }
}

export const MODULE_LIST: ModuleDefinition[] = OPTIONAL_MODULE_IDS.map((id) => MODULES[id])

const CORE_PAGE_SET = new Set<string>(CORE_PAGES)

export function isCorePage(page: Page): boolean {
  return CORE_PAGE_SET.has(page)
}

export function isOptionalModuleId(value: string): value is OptionalModuleId {
  return (OPTIONAL_MODULE_IDS as readonly string[]).includes(value)
}

/** The optional module that owns a route, or null for core routes. */
export function moduleForPage(page: Page): OptionalModuleId | null {
  for (const id of OPTIONAL_MODULE_IDS) {
    if (MODULES[id].routes.includes(page)) return id
  }
  return null
}

export function allModulesEnabled(): Record<OptionalModuleId, boolean> {
  return OPTIONAL_MODULE_IDS.reduce(
    (acc, id) => {
      acc[id] = true
      return acc
    },
    {} as Record<OptionalModuleId, boolean>
  )
}

export function minimalModules(): Record<OptionalModuleId, boolean> {
  return OPTIONAL_MODULE_IDS.reduce(
    (acc, id) => {
      acc[id] = false
      return acc
    },
    {} as Record<OptionalModuleId, boolean>
  )
}

/** Dependencies of a module, transitively, excluding the module itself. */
export function moduleDependencies(id: OptionalModuleId): OptionalModuleId[] {
  const out: OptionalModuleId[] = []
  const walk = (current: OptionalModuleId) => {
    for (const dependency of MODULES[current].dependencies) {
      if (out.includes(dependency)) continue
      out.push(dependency)
      walk(dependency)
    }
  }
  walk(id)
  return out
}

/** Modules that must be off when `id` is switched off. */
export function modulesDependingOn(id: OptionalModuleId): OptionalModuleId[] {
  return OPTIONAL_MODULE_IDS.filter((candidate) => moduleDependencies(candidate).includes(id))
}

export interface ModuleToggleResult {
  enabled: Record<OptionalModuleId, boolean>
  /** Modules that were switched off automatically (dependency rule). */
  autoDisabled: OptionalModuleId[]
  /** Modules that were switched on automatically (dependency rule). */
  autoEnabled: OptionalModuleId[]
}

export function toggleModule(
  enabled: Record<OptionalModuleId, boolean>,
  id: OptionalModuleId,
  on: boolean
): ModuleToggleResult {
  const next = { ...enabled, [id]: on }
  const autoDisabled: OptionalModuleId[] = []
  const autoEnabled: OptionalModuleId[] = []
  if (!on) {
    for (const dependent of modulesDependingOn(id)) {
      if (next[dependent]) {
        next[dependent] = false
        autoDisabled.push(dependent)
      }
    }
  } else {
    for (const dependency of moduleDependencies(id)) {
      if (dependency !== id && !next[dependency]) {
        next[dependency] = true
        autoEnabled.push(dependency)
      }
    }
  }
  return { enabled: next, autoDisabled, autoEnabled }
}

export function isModuleOn(
  modules: { enabled?: Record<string, boolean> } | null | undefined,
  id: OptionalModuleId
): boolean {
  // Missing settings mean every module stays on (existing users, old backups).
  if (!modules?.enabled) return true
  const value = modules.enabled[id]
  return value === undefined ? true : value !== false
}

export function enabledForPreset(preset: PresetId): Record<OptionalModuleId, boolean> {
  if (preset === 'everything') return allModulesEnabled()
  if (preset === 'minimal' || preset === 'paper') return minimalModules()
  return {
    ...minimalModules(),
    academics: true,
    notes: true,
    reviews: true
  }
}

export const PRESET_IDS: PresetId[] = ['minimal', 'student', 'everything', 'paper']

export const PRESET_LABEL_KEYS: Record<PresetId, string> = {
  minimal: 'modules.presets.minimal.label',
  student: 'modules.presets.student.label',
  everything: 'modules.presets.everything.label',
  paper: 'modules.presets.paper.label'
}

export const PRESET_DESCRIPTION_KEYS: Record<PresetId, string> = {
  minimal: 'modules.presets.minimal.description',
  student: 'modules.presets.student.description',
  everything: 'modules.presets.everything.description',
  paper: 'modules.presets.paper.description'
}

/** Optional routes that are currently reachable. */
export function enabledOptionalPages(
  modules: { enabled?: Record<string, boolean> } | null | undefined
): Page[] {
  return MODULE_LIST.filter((definition) => isModuleOn(modules, definition.id)).flatMap(
    (definition) => definition.routes
  )
}

/* ------------------------------------------------------------------ */
/* Usage tracking and the one quiet hint                                */
/* ------------------------------------------------------------------ */

export const USAGE_HINT_DAYS = 60
export const HINT_DISMISS_DAYS = 90
const DAY_MS = 24 * 60 * 60 * 1000

export interface ModulesStateLike {
  enabled?: Record<string, boolean>
  lastUsed?: Record<string, string>
  hintDismissedUntil?: Record<string, string>
}

/** Modules an enabled optional module has not been used for a while. */
export function usageHintCandidates(
  modules: ModulesStateLike | null | undefined,
  now: Date = new Date()
): OptionalModuleId[] {
  if (!modules?.lastUsed) return []
  const nowMs = now.getTime()
  return OPTIONAL_MODULE_IDS.filter((id) => {
    if (!isModuleOn(modules, id)) return false
    const used = modules.lastUsed?.[id]
    if (!used) return false
    const usedMs = Date.parse(used)
    if (!Number.isFinite(usedMs)) return false
    if (nowMs - usedMs < USAGE_HINT_DAYS * DAY_MS) return false
    const dismissed = modules.hintDismissedUntil?.[id]
    if (dismissed) {
      const dismissedMs = Date.parse(dismissed)
      if (Number.isFinite(dismissedMs) && dismissedMs > nowMs) return false
    }
    return true
  })
}

export function snoozeUntil(now: Date = new Date()): string {
  return new Date(now.getTime() + HINT_DISMISS_DAYS * DAY_MS).toISOString()
}

/* ------------------------------------------------------------------ */
/* Navigation groups (Phase 18b)                                       */
/* ------------------------------------------------------------------ */

export type NavGroupId = 'home' | 'plan' | 'focus' | 'review' | 'apps'

export const NAV_GROUP_IDS: NavGroupId[] = ['home', 'plan', 'focus', 'review', 'apps']

export const NAV_GROUP_LABEL_KEYS: Record<NavGroupId, string> = {
  home: 'nav.home',
  plan: 'nav.plan',
  focus: 'nav.focus',
  review: 'nav.review',
  apps: 'nav.apps'
}

/** Default landing page for each bottom-bar item. */
export const NAV_GROUP_HOME: Record<NavGroupId, Page> = {
  home: 'home',
  profile: 'apps',
  plan: 'later',
  focus: 'focus',
  review: 'week',
  apps: 'apps'
}

/**
 * Single route-to-group map. Every page in the router must appear here;
 * the registry-consistency test asserts completeness.
 */
export const ROUTE_GROUPS: Record<Page, NavGroupId> = {
  home: 'home',
  profile: 'apps',
  later: 'plan',
  projects: 'plan',
  learning: 'plan',
  deadlines: 'plan',
  timeline: 'plan',
  focus: 'focus',
  refresh: 'focus',
  week: 'review',
  done: 'review',
  insights: 'review',
  consistency: 'review',
  weeklyReview: 'review',
  eveningReview: 'review',
  academics: 'apps',
  namaz: 'apps',
  ramadan: 'apps',
  ramadanHistory: 'apps',
  money: 'apps',
  guitar: 'apps',
  notes: 'apps',
  accounts: 'apps',
  apps: 'apps',
  vault: 'apps',
  settings: 'apps',
  backup: 'apps',
  about: 'apps',
  whatsnew: 'apps',
  habit: 'home'
}

export function routeGroupForPage(page: Page): NavGroupId {
  return ROUTE_GROUPS[page]
}

export interface ShellSegment {
  id: string
  labelKey: string
  page: Page
  category?: string
}

/** Plan shell segments, in bar order. */
export const PLAN_SEGMENTS: ShellSegment[] = [
  { id: 'later', labelKey: 'nav.later', page: 'later' },
  { id: 'projects', labelKey: 'nav.projects', page: 'projects' },
  { id: 'learning', labelKey: 'nav.learning', page: 'learning' },
  { id: 'deadlines', labelKey: 'later.deadlines', page: 'deadlines' },
  { id: 'timeline', labelKey: 'nav.timeline', page: 'timeline' }
]

/** Focus shell segments; Sounds/Breaks/Metronome open Refresh tabs. */
export const FOCUS_SEGMENTS: ShellSegment[] = [
  { id: 'timer', labelKey: 'nav.timer', page: 'focus' },
  { id: 'sounds', labelKey: 'refresh.tabSounds', page: 'refresh', category: 'sounds' },
  { id: 'breaks', labelKey: 'refresh.tabBreaks', page: 'refresh', category: 'breaks' },
  { id: 'metronome', labelKey: 'refresh.tabMetronome', page: 'refresh', category: 'metronome' }
]

export function reviewSegments(modules: { enabled?: Record<string, boolean> } | null | undefined): ShellSegment[] {
  const segments: ShellSegment[] = [
    { id: 'week', labelKey: 'nav.week', page: 'week' },
    { id: 'done', labelKey: 'nav.done', page: 'done' }
  ]
  if (isModuleOn(modules, 'insights')) {
    segments.push({ id: 'insights', labelKey: 'nav.insights', page: 'insights' })
    segments.push({ id: 'consistency', labelKey: 'more.consistency', page: 'consistency' })
  }
  if (isModuleOn(modules, 'reviews')) {
    segments.push({ id: 'weeklyReview', labelKey: 'more.weeklyReview', page: 'weeklyReview' })
    segments.push({ id: 'eveningReview', labelKey: 'eveningReview.title', page: 'eveningReview' })
  }
  return segments
}

export function stampUsage(
  lastUsed: Record<string, string> | undefined,
  id: OptionalModuleId,
  now: Date = new Date()
): Record<string, string> {
  return { ...(lastUsed ?? {}), [id]: now.toISOString() }
}

/* ------------------------------------------------------------------ */
/* Settings normalization                                              */
/* ------------------------------------------------------------------ */

function normalizeDateMap(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object') return {}
  const out: Record<string, string> = {}
  for (const id of OPTIONAL_MODULE_IDS) {
    const value = (raw as Record<string, unknown>)[id]
    if (typeof value === 'string' && Number.isFinite(Date.parse(value))) {
      out[id] = new Date(value).toISOString()
    }
  }
  return out
}

/**
 * Normalizes the stored modules setting.
 *
 * - A missing setting means every module is on. This is what existing users,
 *   old backups and old imports get, so nothing ever disappears by accident.
 * - Explicit `false` values are honoured; unknown or missing ids stay on.
 * - The namaz/ramadan dependency is repaired both ways.
 */
export function normalizeModulesSettings(raw: unknown): ModulesSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Partial<ModulesSettings>
  const enabled: Record<string, boolean> = {}
  const rawEnabled = input.enabled && typeof input.enabled === 'object' ? input.enabled : null
  for (const id of OPTIONAL_MODULE_IDS) {
    enabled[id] = rawEnabled ? rawEnabled[id] !== false : true
  }
  // Dependency repair: ramadan cannot be on while namaz is off.
  if (!enabled.namaz) enabled.ramadan = false
  return {
    enabled,
    onboardingChoiceDone: input.onboardingChoiceDone === true,
    tidyCardSeen: input.tidyCardSeen === true,
    lastUsed: normalizeDateMap(input.lastUsed),
    hintDismissedUntil: normalizeDateMap(input.hintDismissedUntil)
  }
}

