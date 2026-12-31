import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { isDemoMode, storageKey } from './lib/demo'
import { DemoBanner } from './features/demo/DemoBanner'
import { useTranslation } from 'react-i18next'
import { X } from '@phosphor-icons/react'
import type { Page } from './types'
import { resolvePageAlias } from './lib/routes'
import { ensureFirstUse } from './db/actions'
import { checkDatabase, type DatabaseHealth } from './db/health'
import { requestPersistence } from './lib/storage'
import { TimerProvider } from './hooks/useTimer'
import { useSettings } from './hooks/useSettings'
import { setLanguage } from './i18n'
import {
  applyAppearance,
  applyMotion,
  applyTheme,
  writeStoredAppearance,
  writeStoredMotion,
  writeStoredTheme
} from './lib/theme'
import { Header } from './components/layout/Header'
import { BottomNav } from './components/layout/BottomNav'
import { DbWarning } from './components/DbWarning'
import { StatusBanners } from './components/StatusBanners'
import { UpdatePrompt } from './components/UpdatePrompt'
import { InstallPrompt } from './components/InstallPrompt'
import { ScrollToTopButton } from './components/ui/ScrollToTopButton'
import { FloatingMiniTimer } from './components/focus/FloatingMiniTimer'
import { ReminderToaster } from './features/reminders/ReminderToaster'
import { NamazPauseBanner } from './features/namaz/NamazPauseBanner'
import { CompleteItemProvider } from './features/subtasks/CompleteItemProvider'
import { AmbientBridge } from './features/refresh/AmbientBridge'
import { UndoToast } from './components/ui/UndoToast'
import { Skeleton } from './components/ui/Skeleton'
import { CelebrationHost } from './components/celebrations/CelebrationHost'
import { GlobalQuickAdd, GlobalQuickAddButton } from './components/home/GlobalQuickAdd'
import { goShortcutPage, shouldHandleShortcut } from './lib/keyboard'
import { shouldShowWhatsNew } from './lib/whatsNew'
import { appVersion } from './lib/version'
import { undoLast } from './lib/undoService'
import { runAutoBackupIfDue } from './lib/autoBackup'
import { warmUpAudio } from './lib/feedback'
import { writeStoredAmoled } from './lib/theme'
import { backfillVaultMetaIfNeeded } from './lib/vaultMeta'
import { useAppBadge } from './hooks/useAppBadge'
import { useAppLock } from './hooks/useAppLock'
import { rolloverToday, undoRollover } from './db/actions'
import { ShareToast } from './features/share/ShareToast'
import { BackgroundAurora } from './components/ui/BackgroundAurora'
import { useShareTarget } from './features/share/useShareTarget'
import { HomePage } from './pages/HomePage'
import { PLAN_SEGMENTS, focusSegments, isModuleOn, moduleForPage, reviewSegments, routeGroupForPage, stampUsage } from './modules/registry'
import { SegmentedShell, segmentIdForPage } from './components/layout/SegmentedShell'
import { ModuleOffPage } from './modules/ModuleOffPage'

// Route-level code splitting keeps the first paint small. Home is the landing
// screen and therefore part of the shell; overlays load only when opened.
const SearchOverlay = lazy(() =>
  import('./features/search/SearchOverlay').then((module) => ({ default: module.SearchOverlay }))
)
const Onboarding = lazy(() => import('./components/Onboarding').then((module) => ({ default: module.Onboarding })))
const WhatsNewSheet = lazy(() =>
  import('./components/command/WhatsNewSheet').then((module) => ({ default: module.WhatsNewSheet }))
)
const KeyboardHelpSheet = lazy(() =>
  import('./components/command/KeyboardHelpSheet').then((module) => ({ default: module.KeyboardHelpSheet }))
)
const FocusPage = lazy(() => import('./pages/FocusPage').then((module) => ({ default: module.FocusPage })))
const WeekPage = lazy(() => import('./pages/WeekPage').then((module) => ({ default: module.WeekPage })))
const LaterPage = lazy(() => import('./pages/LaterPage').then((module) => ({ default: module.LaterPage })))
const ProjectsPage = lazy(() => import('./pages/ProjectsPage').then((module) => ({ default: module.ProjectsPage })))
const LearningPage = lazy(() => import('./pages/LearningPage').then((module) => ({ default: module.LearningPage })))
const DonePage = lazy(() => import('./pages/DonePage').then((module) => ({ default: module.DonePage })))
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((module) => ({ default: module.SettingsPage })))
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((module) => ({ default: module.ProfilePage })))
const SharedPage = lazy(() => import('./pages/SharedPage').then((module) => ({ default: module.SharedPage })))
const ChatView = lazy(() => import('./components/chat/ChatView').then((module) => ({ default: module.ChatView })))
const BackupPage = lazy(() => import('./pages/BackupPage').then((module) => ({ default: module.BackupPage })))
const AboutPage = lazy(() => import('./pages/AboutPage').then((module) => ({ default: module.AboutPage })))
const NamazPage = lazy(() =>
  import('./features/namaz/NamazPage').then((module) => ({ default: module.NamazPage }))
)
const AccountsPage = lazy(() =>
  import('./features/accounts/AccountsPage').then((module) => ({ default: module.AccountsPage }))
)
const AcademicsPage = lazy(() =>
  import('./features/academics/AcademicsPage').then((module) => ({ default: module.AcademicsPage }))
)
const EveningReviewPage = lazy(() =>
  import('./pages/EveningReviewPage').then((module) => ({ default: module.EveningReviewPage }))
)
const ConsistencyPage = lazy(() =>
  import('./pages/ConsistencyPage').then((module) => ({ default: module.ConsistencyPage }))
)
const RefreshPage = lazy(() =>
  import('./pages/RefreshPage').then((module) => ({ default: module.RefreshPage }))
)
const WhatsNewPage = lazy(() =>
  import('./pages/WhatsNewPage').then((module) => ({ default: module.WhatsNewPage }))
)
const TimelinePage = lazy(() =>
  import('./pages/TimelinePage').then((module) => ({ default: module.TimelinePage }))
)
const InsightsPage = lazy(() =>
  import('./pages/InsightsPage').then((module) => ({ default: module.InsightsPage }))
)
const MoneyPage = lazy(() =>
  import('./pages/MoneyPage').then((module) => ({ default: module.MoneyPage }))
)
const HabitDetailPage = lazy(() =>
  import('./pages/HabitDetailPage').then((module) => ({ default: module.HabitDetailPage }))
)
const RamadanPage = lazy(() =>
  import('./pages/RamadanPage').then((module) => ({ default: module.RamadanPage }))
)
const RamadanHistoryPage = lazy(() =>
  import('./pages/RamadanHistoryPage').then((module) => ({ default: module.RamadanHistoryPage }))
)
const CommandPalette = lazy(() =>
  import('./components/command/CommandPalette').then((module) => ({ default: module.CommandPalette }))
)
const LockScreen = lazy(() =>
  import('./components/lock/LockScreen').then((module) => ({ default: module.LockScreen }))
)
const NotesPage = lazy(() => import('./pages/NotesPage').then((module) => ({ default: module.NotesPage })))
const WeeklyReviewPage = lazy(() =>
  import('./pages/WeeklyReviewPage').then((module) => ({ default: module.WeeklyReviewPage }))
)
const GuitarPage = lazy(() => import('./pages/GuitarPage').then((module) => ({ default: module.GuitarPage })))
const AppsPage = lazy(() => import('./pages/AppsPage').then((module) => ({ default: module.AppsPage })))
const VaultPage = lazy(() => import('./pages/VaultPage').then((module) => ({ default: module.VaultPage })))

interface AppRoute {
  page: Page
  category: string | null
  edit: number | null
  section: string | null
}

const SETTINGS_SECTIONS = [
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
] as const

function parseNotePreset(category: string): { parentType: import('./types').NoteParentType; parentId: number } | null {
  const [type, rawId] = category.split(':')
  const id = Number(rawId)
  if (
    (type === 'project' || type === 'subject' || type === 'chapter' || type === 'item') &&
    Number.isInteger(id) &&
    id > 0
  ) {
    return { parentType: type, parentId: id }
  }
  return null
}

function readRoute(): AppRoute {
  const hash = window.location.hash.replace(/^#\/?/, '')
  const [path, query = ''] = hash.split('?')
  const params = new URLSearchParams(query)
  const rawEdit = Number(params.get('edit'))
  const [pagePart, sectionPart] = path.split('/')
  const page = resolvePageAlias(pagePart) ?? 'home'
  return {
    page,
    category: params.get('c'),
    edit: Number.isInteger(rawEdit) && rawEdit > 0 ? rawEdit : null,
    section:
      page === 'settings' &&
      sectionPart &&
      (SETTINGS_SECTIONS as readonly string[]).includes(sectionPart)
        ? sectionPart
        : null
  }
}

function isEditableTargetLocal(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName.toLowerCase()
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable
}

function RouteFallback() {
  const { t } = useTranslation()
  // Skeleton only after 150ms so fast lazy loads never flash.
  const [show, setShow] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setShow(true), 150)
    return () => window.clearTimeout(id)
  }, [])
  if (!show) return <div className="min-h-[45vh]" aria-busy="true" aria-label={t('common.loading')} />
  return (
    <div className="min-h-[45vh] space-y-3" aria-busy="true" aria-label={t('common.loading')}>
      <Skeleton className="h-24" />
      <Skeleton className="h-16" />
    </div>
  )
}

/** Keeps i18next and <html lang> in step with the saved setting. */
function LanguageSync() {
  const { settings, ready } = useSettings()
  useEffect(() => {
    if (ready) setLanguage(settings.language)
  }, [ready, settings.language])
  return null
}

/**
 * Applies the saved theme, mirrors it for the pre-paint boot script and,
 * for `system`, follows prefers-color-scheme changes while the app is open.
 */
function ThemeSync() {
  const { settings, ready } = useSettings()
  useEffect(() => {
    if (!ready) return
    if (!ready) return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const sync = () => {
      applyTheme(settings.theme, media.matches)
      writeStoredTheme(settings.theme)
      applyAppearance(settings.accentColor, settings.fontSize)
      writeStoredAppearance(settings.accentColor, settings.fontSize)
      document.documentElement.setAttribute('data-amoled', settings.amoledBlack ? 'true' : 'false')
      writeStoredAmoled(settings.amoledBlack)
      applyMotion(settings.reduceMotion)
      writeStoredMotion(settings.reduceMotion)
    }
    sync()
    if (settings.theme !== 'system') return
    media.addEventListener('change', sync)
    // Evening auto-dark: re-apply at the hour boundary while the app stays
    // open, so the switch at 18:00 happens without a reload.
    const timer = window.setInterval(sync, 60_000)
    return () => {
      media.removeEventListener('change', sync)
      window.clearInterval(timer)
    }
  }, [ready, settings.theme, settings.accentColor, settings.fontSize, settings.reduceMotion, settings.amoledBlack])
  return null
}

export default function App() {
  const { t } = useTranslation()
  const [route, setRoute] = useState<AppRoute>(readRoute)
  const [searchOpen, setSearchOpen] = useState(false)
  const share = useShareTarget()
  const [database, setDatabase] = useState<DatabaseHealth | null>(null)
  const [rollover, setRollover] = useState<{ unscheduledIds: number[]; scheduledIds: number[] } | null>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [quickAddOpen, setQuickAddOpen] = useState(false)

  // Android app shortcut "Quick add" lands with ?quick=1: open quick add
  // once, then strip the query so reloads stay clean.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('quick') !== '1') return
    setQuickAddOpen(true)
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`)
  }, [])
  const [helpOpen, setHelpOpen] = useState(false)
  const [whatsNewOpen, setWhatsNewOpen] = useState(false)
  const { settings, updateSettings, ready: settingsReady } = useSettings()
  useAppBadge(settings.appBadge)
  const { locked, unlock } = useAppLock()
  const gChordRef = useRef<number | null>(null)
  const [introDone, setIntroDone] = useState(() => {
    try {
      return localStorage.getItem(storageKey('tarteeb.onboardingDone')) === '1'
    } catch {
      return false
    }
  })
  const page = route.page
  const offModule = moduleForPage(page)
  const moduleOff = settingsReady && offModule != null && !isModuleOn(settings.modules, offModule)

  const navGroup = routeGroupForPage(page)
  const inPlan = navGroup === 'plan'
  const inFocus = navGroup === 'focus'
  const inReview = navGroup === 'review'
  const reviewSegs = reviewSegments(settings.modules)

  // Record local last-used stamps for the quiet 60-day Modules hint.
  const usageStampRef = useRef<string>('')
  useEffect(() => {
    if (!settingsReady || isDemoMode() || !offModule) return
    if (!isModuleOn(settings.modules, offModule)) return
    const stampKey = `${offModule}:${new Date().toISOString().slice(0, 10)}`
    if (usageStampRef.current === stampKey) return
    usageStampRef.current = stampKey
    void updateSettings({
      modules: {
        ...settings.modules,
        lastUsed: stampUsage(settings.modules.lastUsed, offModule)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, settingsReady])

  // Demo mode: lazily seed the sample database once, before showing data.
  const [demoReady, setDemoReady] = useState(() => !isDemoMode())
  useEffect(() => {
    if (!isDemoMode()) return
    let cancelled = false
    void import('./features/demo/seedDemo')
      .then((m) => m.ensureDemoSeeded())
      .then(() => {
        if (!cancelled) setDemoReady(true)
      })
      .catch(() => {
        if (!cancelled) setDemoReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const finishIntro = useCallback(() => setIntroDone(true), [])

  // Unlock audio on the first real gesture so later completion sounds
  // (which happen long after any tap) are not stuck suspended (review fix).
  useEffect(() => {
    const warm = () => warmUpAudio()
    window.addEventListener('pointerdown', warm, { once: true })
    window.addEventListener('keydown', warm, { once: true })
    return () => {
      window.removeEventListener('pointerdown', warm)
      window.removeEventListener('keydown', warm)
    }
  }, [])

  // Backfill vault search metadata once at boot (older saved items).
  useEffect(() => {
    void backfillVaultMetaIfNeeded()
  }, [])

  // Daily automatic backup to the chosen folder (extras 7); demo excluded.
  useEffect(() => {
    if (!settingsReady || !settings.autoBackupEnabled) return
    void runAutoBackupIfDue(true)
  }, [settingsReady, settings.autoBackupEnabled])

  const navigate = useCallback(
    (next: Page, options?: { category?: string; edit?: number; section?: string; replace?: boolean }) => {
      const params = new URLSearchParams()
      if (options?.category) params.set('c', options.category)
      if (options?.edit != null) params.set('edit', String(options.edit))
      const query = params.toString() ? `?${params.toString()}` : ''
      const sectionPath =
        next === 'settings' && options?.section ? `/${options.section}` : ''
      const hashPath = next === 'home' ? '/' : `/${next}${sectionPath}${query}`
      if (options?.replace) {
        window.history.replaceState(null, '', `#${hashPath}`)
      } else {
        window.location.hash = hashPath
      }
      setRoute({
        page: next,
        category: options?.category ?? null,
        edit: options?.edit ?? null,
        section: next === 'settings' ? (options?.section ?? null) : null
      })
      if (!options?.replace) window.scrollTo({ top: 0 })
    },
    []
  )

  const goHome = useCallback(() => {
    setSearchOpen(false)
    if (page === 'home') {
      window.scrollTo({ top: 0 })
      return
    }
    navigate('home')
  }, [navigate, page])

  useEffect(() => {
    const onHashChange = () => {
      setRoute(readRoute())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
      if (searchOpen) return
      if (typeof window.matchMedia === 'function' && !window.matchMedia('(min-width: 768px)').matches) return
      if (isEditableTargetLocal(document.activeElement)) return
      event.preventDefault()
      setSearchOpen(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [searchOpen])

  const closeSearch = useCallback(() => {
    setSearchOpen(false)
    window.setTimeout(() => {
      document.getElementById('tarteeb-search-trigger')?.focus()
    }, 0)
  }, [])

  const hasBrainDump = page === 'home'

  // Keyboard shortcuts: /, n, ?, g-chords and Ctrl/Cmd+Z (undo). Ctrl/Cmd+K opens the palette.
  useEffect(() => {
    if (!settingsReady) return
    const onKey = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey
      if (mod && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen(true)
        return
      }
      if (mod && event.key.toLowerCase() === 'z') {
        if (isEditableTargetLocal(document.activeElement)) return
        event.preventDefault()
        void undoLast()
        return
      }
      if (!shouldHandleShortcut(event, settings.shortcuts.enabled)) return
      if (searchOpen || paletteOpen || quickAddOpen || helpOpen) return

      if (event.key === '/') {
        event.preventDefault()
        setSearchOpen(true)
      } else if (event.key === 'n') {
        event.preventDefault()
        setQuickAddOpen(true)
      } else if (event.key === '?') {
        event.preventDefault()
        setHelpOpen(true)
      } else if (event.key.toLowerCase() === 'g') {
        gChordRef.current = window.setTimeout(() => {
          gChordRef.current = null
        }, 800)
      } else if (gChordRef.current != null) {
        const page = goShortcutPage(event.key)
        if (page) {
          window.clearTimeout(gChordRef.current)
          gChordRef.current = null
          navigate(page)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [settingsReady, settings.shortcuts.enabled, searchOpen, paletteOpen, quickAddOpen, helpOpen, navigate])

  useEffect(() => {
    void checkDatabase().then(setDatabase)
    void ensureFirstUse().catch(() => {
      setDatabase({ available: false, message: '' })
    })
    void rolloverToday().then((result) => {
      if (result.scheduledIds.length > 0 || result.unscheduledIds.length > 0) {
        setRollover({ unscheduledIds: result.unscheduledIds, scheduledIds: result.scheduledIds })
      }
    })
  }, [])

  useEffect(() => {
    // Persistence is best-effort. Some browsers only grant it after a user
    // gesture, so retry once on the first tap or key press — silently.
    let cancelled = false
    let retried = false
    const retry = () => {
      if (retried) return
      retried = true
      void requestPersistence()
    }
    void requestPersistence().then((persisted) => {
      if (persisted || cancelled) return
      window.addEventListener('pointerdown', retry, { once: true, passive: true })
      window.addEventListener('keydown', retry, { once: true })
    })
    return () => {
      cancelled = true
      window.removeEventListener('pointerdown', retry)
      window.removeEventListener('keydown', retry)
    }
  }, [])

  useEffect(() => {
    if (!settingsReady) return
    const version = appVersion()
    setWhatsNewOpen(
      shouldShowWhatsNew(settings.lastSeenVersion, version, settings.lastSeenVersion === null && !settings.onboardingDone)
    )
  }, [settingsReady, settings.lastSeenVersion, settings.onboardingDone])

  return (
    <TimerProvider>
      <CompleteItemProvider>
        <AmbientBridge />
        <ThemeSync />
        <LanguageSync />
      <div className="min-h-dvh min-[900px]:pl-[76px]">
        <BackgroundAurora />
        <ReminderToaster hidden={locked || isDemoMode()} />
        {!demoReady ? (
          <main className="mx-auto w-full max-w-2xl px-4 pt-6">
            <RouteFallback />
          </main>
        ) : locked ? (
          <Suspense fallback={null}>
            <LockScreen onUnlock={unlock} />
          </Suspense>
        ) : (
          <>
        <Header page={page} onHome={goHome} onSettings={() => navigate('settings')} onSearch={() => setSearchOpen(true)} onPalette={() => setPaletteOpen(true)} />
        <StatusBanners />
        {database && !database.available && <DbWarning message={t('errors.dbUnavailable')} />}
        <NamazPauseBanner />
        <main
          key={routeGroupForPage(page)}
          className={`mx-auto w-full max-w-2xl animate-rise px-4 pt-5 ${isDemoMode() ? 'pb-48' : 'pb-28'} ${
            page === 'home' ? 'min-[900px]:max-w-[1060px]' : ''
          }`}
        >
          <Suspense fallback={<RouteFallback />}>
            {!introDone ? (
              <div className="min-h-[55vh]" aria-hidden="true" />
            ) : moduleOff && offModule ? (
              <ModuleOffPage
                moduleId={offModule}
                onBack={() => {
                  if (window.history.length > 1) window.history.back()
                  else navigate('home')
                }}
              />
            ) : (
              <>
                {page === 'home' && <HomePage onNavigate={navigate} shareHighlight={share.highlight} />}
                {inFocus && (
                  <SegmentedShell segments={focusSegments(settings.modules)} activeId={segmentIdForPage(focusSegments(settings.modules), page, route.category)} onSelect={(seg) => navigate(seg.page, { category: seg.category, replace: true })}>
                    {page === 'focus' && <FocusPage presetCategory={route.category} onNavigate={navigate} />}
                    {page === 'refresh' && <RefreshPage onNavigate={navigate} initialTab={route.category} hideTabs />}
                  </SegmentedShell>
                )}
                {inReview && (
                  <SegmentedShell segments={reviewSegs} activeId={segmentIdForPage(reviewSegs, page, route.category)} onSelect={(seg) => navigate(seg.page, { replace: true })}>
                    {page === 'week' && <WeekPage onNavigate={navigate} />}
                    {page === 'done' && <DonePage onNavigate={navigate} />}
                    {page === 'insights' && <InsightsPage />}
                    {page === 'consistency' && <ConsistencyPage onNavigate={navigate} />}
                    {page === 'weeklyReview' && <WeeklyReviewPage onNavigate={navigate} />}
                    {page === 'eveningReview' && <EveningReviewPage onNavigate={navigate} />}
                  </SegmentedShell>
                )}
                {inPlan && (
                  <SegmentedShell segments={PLAN_SEGMENTS} activeId={segmentIdForPage(PLAN_SEGMENTS, page, route.category)} onSelect={(seg) => navigate(seg.page, { replace: true })}>
                    {page === 'later' && <LaterPage editItemId={route.edit} onNavigate={navigate} />}
                    {page === 'deadlines' && <LaterPage editItemId={route.edit} onNavigate={navigate} deadlinesFocus />}
                    {page === 'projects' && <ProjectsPage />}
                    {page === 'learning' && <LearningPage />}
                    {page === 'timeline' && <TimelinePage onNavigate={navigate} />}
                  </SegmentedShell>
                )}
                {page === 'settings' && <SettingsPage onNavigate={navigate} section={route.section} />}
                {page === 'profile' && <ProfilePage onNavigate={navigate} />}
            {page === 'shared' && <SharedPage />}
                {page === 'chat' && <ChatView />}
                {page === 'backup' && <BackupPage />}
                {page === 'about' && <AboutPage />}
                {page === 'academics' && <AcademicsPage initialTab={route.category} />}
                {page === 'namaz' && <NamazPage onNavigate={navigate} />}
                {page === 'whatsnew' && <WhatsNewPage />}
                {page === 'money' && <MoneyPage />}
                {page === 'habit' && route.edit != null && (
                  <HabitDetailPage habitId={route.edit} onBack={() => navigate('home')} />
                )}
                {page === 'apps' && <AppsPage onNavigate={navigate} />}
                {page === 'vault' && <VaultPage />}
                {page === 'accounts' && <AccountsPage />}
                {page === 'ramadan' && <RamadanPage onNavigate={navigate} />}
                {page === 'ramadanHistory' && <RamadanHistoryPage onNavigate={navigate} />}
                {page === 'guitar' && (
                  <GuitarPage
                    onNavigate={navigate}
                    initialCourseId={route.category && /^\d+$/.test(route.category) ? Number(route.category) : null}
                  />
                )}
                {page === 'notes' && (
                  <NotesPage
                    openNoteId={route.edit}
                    autoNew={route.category === 'new' || (route.category?.startsWith('new:') ?? false)}
                    presetParent={
                      route.category && route.category !== 'new'
                        ? parseNotePreset(route.category.replace(/^new:/, ''))
                        : null
                    }
                  />
                )}
              </>
            )}
          </Suspense>
        </main>
        {share.toast && <ShareToast toast={share.toast} onDismiss={share.dismiss} onUndo={share.undo} />}
        {searchOpen && (
          <Suspense fallback={null}>
            <SearchOverlay open={searchOpen} origin={document.getElementById('tarteeb-search-trigger')} onClose={closeSearch} onNavigate={navigate} />
          </Suspense>
        )}
        <UpdatePrompt hidden={page === 'home'} />
        {page !== 'chat' && <InstallPrompt />}
        <ScrollToTopButton />
        <FloatingMiniTimer currentPage={page} onNavigate={navigate} />
        {isDemoMode() && demoReady && <DemoBanner />}
        <BottomNav page={page} onNavigate={navigate} />
        {(!introDone || (settingsReady && !settings.onboardingDone)) && (
          <Suspense fallback={null}>
            <Onboarding onDone={finishIntro} />
          </Suspense>
        )}
          </>
        )}
      </div>

      {!locked && rollover && (
        <div className="fixed inset-x-4 bottom-24 z-[55] mx-auto flex max-w-md items-center gap-3 rounded-sm border border-line bg-surface px-4 py-3 shadow-paper">
          <p className="min-w-0 flex-1 label-text text-ink">{t('home.rollover.toast')}</p>
          <button
            type="button"
            onClick={() => {
              void undoRollover(rollover)
              setRollover(null)
            }}
            className="shrink-0 label-text font-semibold uppercase tracking-label text-accent-text focus-ring"
          >
            {t('home.rollover.undo')}
          </button>
          <button
            type="button"
            onClick={() => setRollover(null)}
            aria-label={t('common.close')}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:text-ink focus-ring"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {!locked && <GlobalQuickAddButton onOpen={() => setQuickAddOpen(true)} hidden={hasBrainDump || page === 'chat'} />}
      <GlobalQuickAdd open={quickAddOpen && !locked} onClose={() => setQuickAddOpen(false)} />
      {!locked && paletteOpen && (
        <Suspense fallback={null}>
          <CommandPalette
            open={paletteOpen}
            onClose={() => setPaletteOpen(false)}
            onNavigate={navigate}
            onQuickAdd={() => setQuickAddOpen(true)}
          />
        </Suspense>
      )}
      {!locked && helpOpen && (
        <Suspense fallback={null}>
          <KeyboardHelpSheet open={helpOpen} onClose={() => setHelpOpen(false)} />
        </Suspense>
      )}
      <UndoToast />
      <CelebrationHost />
      {whatsNewOpen && (
        <Suspense fallback={null}>
          <WhatsNewSheet
            open={whatsNewOpen}
            version={appVersion()}
            onClose={() => {
              setWhatsNewOpen(false)
              const version = appVersion()
              if (version) void updateSettings({ lastSeenVersion: version })
            }}
          />
        </Suspense>
      )}
      </CompleteItemProvider>
    </TimerProvider>
  )
}
