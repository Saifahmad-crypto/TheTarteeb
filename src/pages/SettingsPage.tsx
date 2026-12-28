import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { AccountCard } from '../components/auth/AccountCard'
import {
  ArrowCounterClockwise,
  ArrowRight,
  BookOpenText,
  CheckCircle,
  CloudArrowDown,
  Database,
  DownloadSimple,
  Eye,
  Globe,
  GraduationCap,
  HardDrives,
  House,
  Info,
  Monitor,
  Palette,
  Plus,
  ShieldCheck,
  Star,
  Sun,
  Trash,
  UploadSimple,
  WarningCircle
} from '@phosphor-icons/react'
import { db } from '../db/db'
import { versionLabel } from '../lib/version'
import { badgeSupported } from '../lib/badge'
import { isDemoMode } from '../lib/demo'
import { deleteAllData, getMeta } from '../db/actions'
import {
  exportBackup,
  hasImportSnapshot,
  importBackup,
  previewBackup,
  undoImport,
  type BackupPreview
} from '../lib/backup'
import { relativeBackupLabel } from '../lib/dates'
import { userMessage } from '../lib/errors'
import { formatBytes, isStandalone, requestPersistence, storageInfo, type StorageInfo } from '../lib/storage'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { useSettings } from '../hooks/useSettings'
import { setLanguage } from '../i18n'
import type { AppLanguage, Settings, ThemePreference } from '../types'
import {
  DEFAULT_ACADEMICS_SETTINGS,
  DEFAULT_NAMAZ_SETTINGS,
  DEFAULT_RAMADAN_SETTINGS,
  DEFAULT_REFRESH_SETTINGS,
  DEFAULT_SETTINGS,
  DEFAULT_FOCUS_GOAL,
  DEFAULT_VOICE_SETTINGS,
  DEFAULT_WEEKLY_REVIEW
} from '../lib/settings'
import { cn } from '../lib/cn'
import { Card, SectionLabel } from '../components/ui/Card'
import { isModuleOn, type OptionalModuleId } from '../modules/registry'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { Onboarding } from '../components/Onboarding'
import { BackupPreviewDialog } from '../components/backup/BackupPreviewDialog'
import { FocusSettings } from '../components/settings/FocusSettings'
import { DeskSettingsCard } from '../components/settings/DeskSettingsCard'
import { HomeLayoutEditor } from '../components/home/HomeLayoutEditor'
import { NamazSettingsCard } from '../features/namaz/NamazSettingsCard'
import { RemindersSettingsCard } from '../features/reminders/RemindersSettingsCard'
import { LocalNote } from './HomePage'
import { AcademicsSettingsCard } from '../components/settings/AcademicsSettingsCard'
import { AcademicsRemindersCard } from '../components/settings/AcademicsRemindersCard'
import { VoiceSettingsCard } from '../components/settings/VoiceSettingsCard'
import { LockSettingsCard } from '../components/settings/LockSettingsCard'
import { WeeklyReviewSettingsCard } from '../components/settings/WeeklyReviewSettingsCard'
import { ShareCardSettingsCard } from '../components/settings/ShareCardSettingsCard'
import { TimelineSettingsCard } from '../components/settings/TimelineSettingsCard'
import { MoneySettingsCard } from '../components/settings/MoneySettingsCard'
import { ModulesSettingsCard } from '../components/settings/ModulesSettingsCard'
import { RamadanSettingsCard } from '../components/settings/RamadanSettingsCard'
import { CelebrationsSettingsCard } from '../components/settings/CelebrationsSettingsCard'

type Busy = 'export' | 'import' | 'preview' | 'persist' | 'delete' | 'undo' | null

const LANGUAGE_OPTIONS: Array<{ value: AppLanguage; labelKey: string; hintKey: string }> = [
  { value: 'en', labelKey: 'settings.language.english', hintKey: 'settings.language.englishHint' },
  { value: 'hinglish', labelKey: 'settings.language.hinglish', hintKey: 'settings.language.hinglishHint' }
]

const THEME_OPTIONS: Array<{ value: ThemePreference; labelKey: string }> = [
  { value: 'light', labelKey: 'settings.theme.light' },
  { value: 'dark', labelKey: 'settings.theme.dark' },
  { value: 'system', labelKey: 'settings.theme.system' }
]

export type SettingsSectionId =
  | 'modules'
  | 'general'
  | 'home'
  | 'focus'
  | 'prayer'
  | 'academics'
  | 'reminders'
  | 'data'
  | 'privacy'
  | 'about'

function settingsSectionReset(id: SettingsSectionId, settings: Settings): Partial<Settings> | null {
  switch (id) {
    case 'general':
      return {
        language: 'en',
        theme: 'system',
        weekStartsOn: 1,
        appBadge: false,
        quickAdd: { smartParsing: true },
        shortcuts: { enabled: true }
      }
    case 'home':
      return {
        deskView: true,
        showDeskLabels: false,
        swipe: { haptics: true },
        celebrations: { ...settings.celebrations, enabled: true }
      }
    case 'focus':
      return {
        focusMinutes: 25,
        shortBreakMinutes: 5,
        longBreakMinutes: 15,
        longBreakEvery: 4,
        sound: true,
        vibration: true,
        refresh: DEFAULT_REFRESH_SETTINGS,
        focusGoal: DEFAULT_FOCUS_GOAL,
        focusGoalHistory: [],
        weeklyReview: DEFAULT_WEEKLY_REVIEW
      }
    case 'prayer':
      return { namaz: DEFAULT_NAMAZ_SETTINGS, ramadan: DEFAULT_RAMADAN_SETTINGS }
    case 'academics':
      return { academics: DEFAULT_ACADEMICS_SETTINGS, timeline: DEFAULT_SETTINGS.timeline }
    case 'privacy':
      return { voice: DEFAULT_VOICE_SETTINGS }
    default:
      return null
  }
}

function SettingsSection({
  id,
  title,
  desc,
  visible,
  highlighted,
  onReset,
  children
}: {
  id: SettingsSectionId
  title: string
  desc: string
  visible: boolean
  highlighted: boolean
  onReset: (() => void) | null
  children: ReactNode
}) {
  const { t } = useTranslation()
  // Collapsible sections (idea 1): the everyday ones start open so the page
  // feels short; a section that is highlighted (search hit or deep link)
  // opens itself and everything can be folded/unfolded by hand.
  const [open, setOpen] = useState(id === 'general' || id === 'home')
  // Sticky section header (polish 2): the title pins to the top while its own
  // content scrolls past. A 1px sentinel rides just above the header; once it
  // leaves the viewport the header is pinned, and only then is the hairline
  // painted — so the resting page stays pixel-identical.
  const pinRef = useRef<HTMLSpanElement>(null)
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    const sentinel = pinRef.current
    if (!sentinel || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry) setStuck(!entry.isIntersecting)
      },
      { threshold: 0 }
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [visible])
  if (!visible) return null
  return (
    <section
      id={`settings-section-${id}`}
      data-section={id}
      data-highlighted={highlighted || undefined}
      aria-label={title}
      className={cn(
        'space-y-5 rounded-[6px] transition-shadow duration-500',
        highlighted && 'ring-2 ring-accent ring-offset-2 ring-offset-page'
      )}
    >
      <div className="sticky top-[env(safe-area-inset-top)] z-20 flex flex-wrap items-start justify-between gap-3 bg-page px-1">
        <span
          ref={pinRef}
          aria-hidden="true"
          className="pointer-events-none absolute -top-0.5 left-0 h-px w-px"
        />
        {stuck && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 -bottom-px h-px bg-line" />
        )}
        {/* The whole title block is a comfortable tap target for folding. */}
        <div
          className="min-w-0 flex-1 cursor-pointer select-none"
          onClick={() => setOpen((value) => !value)}
        >
          <SectionLabel>{title}</SectionLabel>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">{desc}</p>
        </div>
        <div className="flex items-center gap-1">
          {onReset && (
            <Button variant="ghost" size="sm" className="min-w-0" onClick={onReset}>
              {t('settings.reset.button')}
            </Button>
          )}
          <button
            type="button"
            aria-expanded={open}
            aria-label={open ? t('settings.foldSection') : t('settings.unfoldSection')}
            onClick={() => setOpen((value) => !value)}
            className="focus-ring grid h-11 w-11 place-items-center rounded-full text-muted transition-colors hover:text-ink"
          >
            <span
              aria-hidden="true"
              className={cn('text-base leading-none transition-transform', !open && '-rotate-90')}
            >
              ▾
            </span>
          </button>
        </div>
      </div>
      {(open || highlighted) && children}
    </section>
  )
}

export function SettingsPage({
  onNavigate,
  section
}: {
  onNavigate: (page: 'backup') => void
  section?: string | null
}) {
  const { t } = useTranslation()
  const [info, setInfo] = useState<StorageInfo | null>(null)
  const [busy, setBusy] = useState<Busy>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<BackupPreview | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [confirmUndo, setConfirmUndo] = useState(false)
  const [query, setQuery] = useState('')
  const [highlighted, setHighlighted] = useState<string | null>(null)
  const [resetTarget, setResetTarget] = useState<SettingsSectionId | null>(null)
  const [undoResetPatch, setUndoResetPatch] = useState<Partial<Settings> | null>(null)
  // Read-only tour preview (polish 4): opens the real Onboarding in preview
  // mode, so nothing about the saved tour state is touched.
  const [tourPreview, setTourPreview] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const { settings, updateSettings } = useSettings()
  const on = (id: OptionalModuleId) => isModuleOn(settings.modules, id)

  const itemCount = useLiveQuery(() => db.items.count(), []) ?? 0
  const tickCount = useLiveQuery(() => db.habitLogs.count(), []) ?? 0
  const sessionCount = useLiveQuery(() => db.sessions.count(), []) ?? 0
  const namazCount = useLiveQuery(() => db.namazLogs.count(), []) ?? 0
  const accountCount = useLiveQuery(() => db.accounts.count(), []) ?? 0
  const subjectCount = useLiveQuery(() => db.subjects.count(), []) ?? 0
  const attendanceCount = useLiveQuery(() => db.attendance.count(), []) ?? 0
  const recurrenceCount = useLiveQuery(() => db.recurrences.count(), []) ?? 0
  const lastBackup = useLiveQuery(() => getMeta('lastBackupAt'), [])
  const lastModified = useLiveQuery(() => getMeta('lastModifiedAt'), [])
  const undoAvailable = useLiveQuery(() => hasImportSnapshot(), []) ?? false
  const deviceCounts = useLiveQuery(async () => {
    const [tasks, sessions, namazLogs, subjects, accounts] = await Promise.all([
      db.items.where('kind').equals('task').count(),
      db.sessions.count(),
      db.namazLogs.count(),
      db.subjects.count(),
      db.accounts.count()
    ])
    return { tasks, sessions, namazLogs, subjects, accounts }
  }, []) ?? { tasks: 0, sessions: 0, namazLogs: 0, subjects: 0, accounts: 0 }
  const { canInstall, install } = useInstallPrompt()

  useEffect(() => {
    void storageInfo().then(setInfo)
  }, [])

  // Deep link (#/settings/<section>): scroll to the section and highlight it briefly.
  useEffect(() => {
    if (!section) return
    const id = window.setTimeout(() => {
      const el = document.getElementById(`settings-section-${section}`)
      if (!el) return
      const reduceMotion =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
      setHighlighted(section)
    }, 80)
    const clear = window.setTimeout(() => setHighlighted(null), 2800)
    return () => {
      window.clearTimeout(id)
      window.clearTimeout(clear)
    }
  }, [section])

  function sectionMatches(id: SettingsSectionId): boolean {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (tokens.length === 0) return true
    const haystack =
      `${t(`settings.sections.${id}.title`)} ${t(`settings.sections.${id}.desc`)} ${t(`settings.searchKeywords.${id}`)}`.toLowerCase()
    return tokens.every((token) => haystack.includes(token))
  }

  function sectionProps(id: SettingsSectionId) {
    return {
      visible: sectionMatches(id),
      highlighted: highlighted === id,
      onReset: settingsSectionReset(id, settings) ? () => setResetTarget(id) : null
    }
  }

  async function resetSection(id: SettingsSectionId) {
    const patch = settingsSectionReset(id, settings)
    if (!patch) return
    const undo: Partial<Settings> = {}
    for (const key of Object.keys(patch) as Array<keyof Settings>) {
      ;(undo as Record<string, unknown>)[key] = JSON.parse(JSON.stringify(settings[key])) as unknown
    }
    await updateSettings(patch)
    setUndoResetPatch(undo)
    setResetTarget(null)
    flash(t('settings.reset.done'))
  }

  async function undoReset() {
    if (!undoResetPatch) return
    await updateSettings(undoResetPatch)
    setUndoResetPatch(null)
    flash(t('settings.reset.done'))
  }

  function flash(text: string) {
    setMessage(text)
    setError('')
  }

  function chooseLanguage(language: AppLanguage) {
    setLanguage(language)
    void updateSettings({ language })
  }

  function chooseTheme(theme: ThemePreference) {
    void updateSettings({ theme })
  }

  async function lockStorage() {
    setBusy('persist')
    try {
      const ok = await requestPersistence()
      setInfo(await storageInfo())
      flash(ok ? t('settings.messages.persistLocked') : t('settings.messages.persistDenied'))
    } finally {
      setBusy(null)
    }
  }

  async function handleExport() {
    setBusy('export')
    setError('')
    try {
      const filename = await exportBackup()
      flash(t('settings.messages.exportOk', { filename }))
    } catch {
      setError(t('settings.messages.exportFail'))
    } finally {
      setBusy(null)
    }
  }

  async function handlePickFile(file: File) {
    setBusy('preview')
    setError('')
    setPreview(null)
    try {
      setPreview(await previewBackup(file))
    } catch (caught) {
      setError(userMessage(caught, 'errors.backupRead'))
    } finally {
      setBusy(null)
    }
  }

  async function handleImport() {
    if (!preview) return
    setBusy('import')
    try {
      const result = await importBackup(preview.file)
      flash(
        t('settings.messages.importOk', {
          items: result.items,
          sessions: result.sessions,
          namazLogs: result.namazLogs,
          accounts: result.accounts
        })
      )
      setPreview(null)
    } catch (caught) {
      setError(userMessage(caught, 'settings.messages.importFail'))
    } finally {
      setBusy(null)
    }
  }

  async function handleUndo() {
    setBusy('undo')
    try {
      const result = await undoImport()
      flash(t('settings.messages.undoOk', { items: result.items }))
      setConfirmUndo(false)
    } catch (caught) {
      setError(userMessage(caught, 'settings.messages.undoFail'))
      setConfirmUndo(false)
    } finally {
      setBusy(null)
    }
  }

  async function handleDeleteAll() {
    setBusy('delete')
    try {
      await deleteAllData()
      flash(t('settings.messages.deleteOk'))
      setConfirmDelete(false)
    } catch {
      setError(t('settings.messages.deleteFail'))
    } finally {
      setBusy(null)
    }
  }

  const usagePercent =
    info?.usage != null && info?.quota != null && info.quota > 0
      ? Math.min(100, Math.round((info.usage / info.quota) * 100))
      : null

  return (
    <div className="space-y-5">
      <AccountCard />

      <Card>
        <div className="px-4 py-4">
          <label className="block">
            <span className="label-text font-semibold text-label">
              {t('settings.search.label')}
            </span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('settings.search.hint')}
              aria-label={t('settings.search.label')}
              className="mt-2 min-h-[44px] w-full rounded-[2px] border border-field-line bg-field px-3 text-sm text-ink focus-ring"
            />
          </label>
          {query.trim() !== '' &&
            !(
              [
                'general',
                'home',
                'focus',
                ...(on('namaz') ? (['prayer'] as const) : []),
                ...(on('academics') ? (['academics'] as const) : []),
                'reminders',
                'data',
                'privacy',
                'about'
              ] as const
            ).some((id) => sectionMatches(id)) && (
              <p className="mt-2 label-text leading-relaxed text-muted" role="status">
                {t('settings.search.noResults')}
              </p>
            )}
        </div>
      </Card>

      {message && (
        <div className="flex items-start gap-2 rounded-[2px] border border-success/35 bg-success/[0.07] px-3 py-2.5 text-xs text-ink" role="status">
          <CheckCircle size={16} className="mt-0.5 shrink-0 text-success" />
          {message}
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-[2px] border border-danger/35 bg-danger/[0.07] px-3 py-2.5 text-xs text-ink" role="alert">
          <WarningCircle size={16} className="mt-0.5 shrink-0 text-danger" weight="fill" />
          {error}
        </div>
      )}

      {undoResetPatch && (
        <div className="flex items-center justify-between gap-3 rounded-[2px] border border-line bg-surface-2/50 px-3.5 py-3" role="status">
          <p className="label-text leading-relaxed text-muted">{t('settings.reset.done')}</p>
          <Button variant="ghost" size="sm" className="shrink-0" onClick={() => void undoReset()}>
            {t('settings.reset.undo')}
          </Button>
        </div>
      )}

      <SettingsSection
        id="modules"
        title={t('settings.sections.modules.title')}
        desc={t('settings.sections.modules.desc')}
        {...sectionProps('modules')}
      >

        <ModulesSettingsCard />

      </SettingsSection>

      <SettingsSection
        id="general"
        title={t('settings.sections.general.title')}
        desc={t('settings.sections.general.desc')}
        {...sectionProps('general')}
      >

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel icon={<Globe size={16} />}>{t('settings.language.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.25rem] leading-tight">{t('settings.language.heading')}</h2>
          <p className="mt-2 text-xs leading-relaxed text-muted">{t('settings.language.body')}</p>
        </div>
        <div className="mt-4 grid gap-2 px-4 pb-4">
          {LANGUAGE_OPTIONS.map((option) => {
            const active = settings.language === option.value
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => chooseLanguage(option.value)}
                aria-pressed={active}
                className={`focus-ring flex items-center justify-between gap-3 rounded-[6px] border px-4 py-3 text-left transition-colors ${
                  active ? 'border-accent bg-accent-soft/60 text-ink' : 'border-line text-ink hover:border-accent/40'
                }`}
              >
                <span>
                  <span className="block text-sm font-medium">{t(option.labelKey)}</span>
                  <span className="mt-0.5 block label-text text-muted">{t(option.hintKey)}</span>
                </span>
                {active && <span className="label-text uppercase tracking-label text-accent-text">{t('settings.language.active')}</span>}
              </button>
            )
          })}
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel icon={<Sun size={16} />}>{t('settings.theme.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.25rem] leading-tight">{t('settings.theme.heading')}</h2>
          <p className="mt-2 text-xs leading-relaxed text-muted">{t('settings.theme.body')}</p>
        </div>
        <div className="px-4 pb-4 pt-4">
          <div
            role="group"
            aria-label={t('settings.theme.label')}
            className="grid grid-cols-3 gap-1 rounded-sm border border-line bg-surface-2 p-1"
          >
            {THEME_OPTIONS.map((option) => {
              const active = settings.theme === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => chooseTheme(option.value)}
                  aria-pressed={active}
                  className={`focus-ring h-10 rounded-xs border label-text font-medium transition-colors ${
                    active
                      ? 'border-accent bg-accent-soft text-ink'
                      : 'border-transparent text-muted hover:text-ink'
                  }`}
                >
                  {t(option.labelKey)}
                </button>
              )
            })}
          </div>
          <p className="mt-2 label-text leading-relaxed text-muted">{t('settings.theme.hint')}</p>
          <label className="mt-3 flex min-h-[44px] items-center justify-between gap-3">
            <span className="text-sm text-ink">{t('settings.amoled.label')}</span>
            <input
              type="checkbox"
              checked={settings.amoledBlack}
              onChange={(event) => void updateSettings({ amoledBlack: event.target.checked })}
              className="h-5 w-5 accent-[rgb(var(--accent))]"
            />
          </label>
          <p className="mt-1 label-text leading-relaxed text-muted">{t('settings.amoled.hint')}</p>
          <label className="mt-3 flex min-h-[44px] items-center justify-between gap-3">
            <span className="text-sm text-ink">{t('settings.quietMode.label')}</span>
            <input
              type="checkbox"
              checked={settings.quietMode}
              onChange={(event) => void updateSettings({ quietMode: event.target.checked })}
              className="h-5 w-5 accent-[rgb(var(--accent))]"
            />
          </label>
          <p className="mt-1 label-text leading-relaxed text-muted">{t('settings.quietMode.hint')}</p>
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel icon={<Palette size={16} />}>{t('settings.accent.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.25rem] leading-tight">{t('settings.accent.heading')}</h2>
          <p className="mt-2 text-xs leading-relaxed text-muted">{t('settings.accent.body')}</p>
        </div>
        <div className="px-4 pb-4 pt-4">
          <div role="group" aria-label={t('settings.accent.label')} className="flex flex-wrap gap-1.5">
            {(
              [
                ['blue', 'accent-swatch-blue'],
                ['crimson', 'accent-swatch-crimson'],
                ['green', 'accent-swatch-green'],
                ['violet', 'accent-swatch-violet'],
                ['amber', 'accent-swatch-amber']
              ] as const
            ).map(([value, swatchClass]) => {
              const active = settings.accentColor === value
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void updateSettings({ accentColor: value })}
                  className={`focus-ring inline-flex min-h-[44px] items-center gap-2 rounded-full border px-3 label-text font-medium transition-colors ${
                    active
                      ? 'border-accent bg-accent-soft text-ink'
                      : 'border-line text-muted hover:text-ink'
                  }`}
                >
                  <span className={`h-4 w-4 shrink-0 rounded-full ${swatchClass}`} aria-hidden="true" />
                  {t(`settings.accent.${value}`)}
                </button>
              )
            })}
          </div>

          <h3 className="mt-5 label-text font-semibold uppercase tracking-label text-label">
            {t('settings.fontSize.heading')}
          </h3>
          <div
            role="group"
            aria-label={t('settings.fontSize.label')}
            className="mt-2 grid grid-cols-3 gap-1 rounded-sm border border-line bg-surface-2 p-1"
          >
            {(
              [
                ['normal', 'settings.fontSize.normal'],
                ['large', 'settings.fontSize.large'],
                ['xlarge', 'settings.fontSize.xlarge']
              ] as const
            ).map(([value, labelKey]) => {
              const active = settings.fontSize === value
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => void updateSettings({ fontSize: value })}
                  className={`focus-ring min-h-[44px] rounded-xs border label-text font-medium transition-colors ${
                    active
                      ? 'border-accent bg-accent-soft text-ink'
                      : 'border-transparent text-muted hover:text-ink'
                  }`}
                >
                  {t(labelKey)}
                </button>
              )
            })}
          </div>
          <p className="mt-2 label-text leading-relaxed text-muted">{t('settings.fontSize.body')}</p>
          <p className="mt-3 rounded-[6px] border border-line bg-field px-3 py-2 text-sm leading-relaxed text-ink">
            {t('settings.fontSize.preview')}
          </p>

          <label className="mt-4 block">
            <span className="label-text font-semibold uppercase tracking-label text-label">
              {t('settings.displayName.label')}
            </span>
            <input
              key={settings.displayName}
              defaultValue={settings.displayName}
              maxLength={40}
              placeholder={t('settings.displayName.placeholder')}
              aria-label={t('settings.displayName.label')}
              className="focus-ring mt-2 h-12 w-full rounded-[2px] border border-field-line bg-field px-3 text-sm text-ink"
              onBlur={(event) => {
                const value = event.target.value.trim()
                if (value !== settings.displayName) void updateSettings({ displayName: value })
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur()
              }}
            />
            <span className="mt-1.5 block label-text leading-relaxed text-muted">
              {t('settings.displayName.hint')}
            </span>
          </label>
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel icon={<Plus size={16} />}>{t('settings.quickAdd.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.25rem] leading-tight">{t('settings.quickAdd.heading')}</h2>
        </div>
        <div className="space-y-1 px-4 py-3">
          <div className="flex min-h-[44px] items-center justify-between gap-3">
            <span className="label-text text-ink">{t('settings.quickAdd.smartParsing')}</span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.quickAdd.smartParsing}
              aria-label={t('settings.quickAdd.smartParsing')}
              onClick={() => void updateSettings({ quickAdd: { smartParsing: !settings.quickAdd.smartParsing } })}
              className={cn(
                'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-ring',
                settings.quickAdd.smartParsing ? 'bg-accent' : 'bg-line'
              )}
            >
              <span className={cn('block h-4 w-4 rounded-full bg-on-accent shadow-sm transition-transform', settings.quickAdd.smartParsing ? 'translate-x-[24px]' : 'translate-x-0.5')} />
            </button>
          </div>
          <div className="flex min-h-[44px] items-center justify-between gap-3">
            <span className="label-text text-ink">{t('settings.shortcuts.title')}</span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.shortcuts.enabled}
              aria-label={t('settings.shortcuts.title')}
              onClick={() => void updateSettings({ shortcuts: { enabled: !settings.shortcuts.enabled } })}
              className={cn(
                'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-ring',
                settings.shortcuts.enabled ? 'bg-accent' : 'bg-line'
              )}
            >
              <span className={cn('block h-4 w-4 rounded-full bg-on-accent shadow-sm transition-transform', settings.shortcuts.enabled ? 'translate-x-[24px]' : 'translate-x-0.5')} />
            </button>
          </div>
          <div className="flex min-h-[44px] items-center justify-between gap-3">
            <span className="label-text text-ink">{t('settings.swipe.haptics')}</span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.swipe.haptics}
              aria-label={t('settings.swipe.haptics')}
              onClick={() => void updateSettings({ swipe: { haptics: !settings.swipe.haptics } })}
              className={cn(
                'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-ring',
                settings.swipe.haptics ? 'bg-accent' : 'bg-line'
              )}
            >
              <span className={cn('block h-4 w-4 rounded-full bg-on-accent shadow-sm transition-transform', settings.swipe.haptics ? 'translate-x-[24px]' : 'translate-x-0.5')} />
            </button>
          </div>
          <div className="flex min-h-[44px] items-center justify-between gap-3">
            <span className="min-w-0">
              <span className="block label-text text-ink">{t('settings.motion.label')}</span>
              <span className="mt-0.5 block label-text leading-relaxed text-muted">{t('settings.motion.hint')}</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.reduceMotion}
              aria-label={t('settings.motion.label')}
              onClick={() => void updateSettings({ reduceMotion: !settings.reduceMotion })}
              className={cn(
                'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-ring',
                settings.reduceMotion ? 'bg-accent' : 'bg-line'
              )}
            >
              <span className={cn('block h-4 w-4 rounded-full bg-on-accent shadow-sm transition-transform', settings.reduceMotion ? 'translate-x-[24px]' : 'translate-x-0.5')} />
            </button>
          </div>
          <p className="label-text leading-relaxed text-muted">{t('settings.quickAdd.body')}</p>
        </div>
      </Card>

      <Card>
        <div className="px-4 py-4">
          <label className="flex min-h-[44px] items-center justify-between gap-4">
            <span className="min-w-0">
              <span className="block label-text text-ink">{t('focus.settings.weekStart')}</span>
              <span className="mt-0.5 block label-text text-muted">{t('focus.settings.weekStartHint')}</span>
            </span>
            <select
              value={settings.weekStartsOn}
              onChange={(event) => void updateSettings({ weekStartsOn: Number(event.target.value) })}
              className="min-h-[44px] shrink-0 rounded-[2px] border border-field-line bg-field px-2 text-sm text-ink focus-ring"
              aria-label={t('focus.settings.weekStart')}
            >
              <option value={1}>{t('focus.settings.monday')}</option>
              <option value={0}>{t('focus.settings.sunday')}</option>
            </select>
          </label>
        </div>
      </Card>

      {badgeSupported() && !isDemoMode() && (
        <Card>
          <div className="px-4 py-4">
            <div className="flex min-h-[44px] items-center justify-between gap-3">
              <span className="min-w-0">
                <span className="block label-text text-ink">{t('settings.badge.title')}</span>
                <span className="mt-0.5 block label-text leading-relaxed text-muted">
                  {t('settings.badge.hint')}
                </span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.appBadge}
                aria-label={t('settings.badge.title')}
                onClick={() => void updateSettings({ appBadge: !settings.appBadge })}
                className={cn(
                  'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-ring',
                  settings.appBadge ? 'bg-accent' : 'bg-line'
                )}
              >
                <span
                  className={cn(
                    'block h-4 w-4 rounded-full bg-on-accent shadow-sm transition-transform',
                    settings.appBadge ? 'translate-x-[24px]' : 'translate-x-0.5'
                  )}
                />
              </button>
            </div>
          </div>
        </Card>
      )}

      </SettingsSection>

      <SettingsSection
        id="home"
        title={t('settings.sections.home.title')}
        desc={t('settings.sections.home.desc')}
        {...sectionProps('home')}
      >

        <DeskSettingsCard />

        <Card>
          <div className="px-4 pt-4">
            <SectionLabel icon={<House size={16} />}>{t('home.customize.open')}</SectionLabel>
            <h2 className="mt-2 font-display text-[1.25rem] leading-tight">{t('home.customize.title')}</h2>
          </div>
          <div className="px-4 pb-4 pt-3">
            <HomeLayoutEditor />
          </div>
        </Card>

        <CelebrationsSettingsCard />

        <ShareCardSettingsCard />

        {on('money') && <MoneySettingsCard />}

      </SettingsSection>

      <SettingsSection
        id="focus"
        title={t('settings.sections.focus.title')}
        desc={t('settings.sections.focus.desc')}
        {...sectionProps('focus')}
      >

        <FocusSettings />
        {on('reviews') && <WeeklyReviewSettingsCard />}

      </SettingsSection>

      {on('namaz') && (
      <SettingsSection
        id="prayer"
        title={t('settings.sections.prayer.title')}
        desc={t('settings.sections.prayer.desc')}
        {...sectionProps('prayer')}
      >

        <NamazSettingsCard />

        {on('ramadan') && <RamadanSettingsCard />}

      </SettingsSection>
      )}

      {on('academics') && (
      <SettingsSection
        id="academics"
        title={t('settings.sections.academics.title')}
        desc={t('settings.sections.academics.desc')}
        {...sectionProps('academics')}
      >

        <AcademicsSettingsCard />

        <AcademicsRemindersCard />

        <TimelineSettingsCard />

      </SettingsSection>
      )}

      <SettingsSection
        id="reminders"
        title={t('settings.sections.reminders.title')}
        desc={t('settings.sections.reminders.desc')}
        {...sectionProps('reminders')}
      >

        <RemindersSettingsCard />

      </SettingsSection>

      <SettingsSection
        id="data"
        title={t('settings.sections.data.title')}
        desc={t('settings.sections.data.desc')}
        {...sectionProps('data')}
      >

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel icon={<Database size={16} />}>{t('settings.data.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.25rem] leading-tight">{t('settings.data.heading')}</h2>
          <p className="mt-2 text-xs leading-relaxed text-muted">{t('settings.data.body')}</p>
        </div>
        <div className="mt-4 grid grid-cols-3 divide-x divide-y divide-line border-t border-line text-center">
          {[
            { label: t('settings.data.items'), value: itemCount },
            { label: t('settings.data.ticks'), value: tickCount },
            { label: t('settings.data.sessions'), value: sessionCount },
            { label: t('settings.data.namaz'), value: namazCount },
            { label: t('settings.data.accounts'), value: accountCount },
            { label: t('settings.data.subjects'), value: subjectCount },
            { label: t('settings.data.attendance'), value: attendanceCount },
            { label: t('settings.data.recurring'), value: recurrenceCount },
            { label: t('settings.data.backup'), value: lastBackup ? t('settings.data.ok') : '—' }
          ].map((row) => (
            <div key={row.label} className="px-2 py-3">
              <p className="font-display text-lg text-ink">{row.value}</p>
              <p className="label-text uppercase tracking-label text-label [overflow-wrap:anywhere]">{row.label}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel icon={<DownloadSimple size={16} />}>{t('settings.backup.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('settings.backup.heading')}</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            {t('settings.backup.last', { label: relativeBackupLabel(lastBackup ?? null) })}
          </p>
          <p className="mt-2 label-text leading-relaxed text-muted">{t('settings.backup.note')}</p>
          <p className="mt-1 label-text leading-relaxed text-muted">{t('settings.backup.extrasHint')}</p>
          {isDemoMode() && (
            <p className="mt-2 text-xs leading-relaxed text-muted">{t('demo.disabledBody')}</p>
          )}
        </div>
        {!isDemoMode() && (
        <div className="flex flex-col gap-2 px-4 py-4 sm:flex-row">
          <Button className="flex-1 sm:order-3" onClick={() => onNavigate('backup')} disabled={busy != null}>
            <ArrowRight size={16} /> {t('settings.backup.move')}
          </Button>
          <Button variant="ghost" className="flex-1" onClick={() => void handleExport()} disabled={busy != null}>
            <DownloadSimple size={16} /> {busy === 'export' ? t('settings.backup.exporting') : t('settings.backup.export')}
          </Button>
          <Button variant="ghost" className="flex-1" onClick={() => fileRef.current?.click()} disabled={busy != null}>
            <UploadSimple size={16} /> {busy === 'preview' ? t('settings.backup.checking') : t('settings.backup.import')}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null
              if (file) void handlePickFile(file)
              event.target.value = ''
            }}
          />
        </div>
        )}
        {undoAvailable && !isDemoMode() && (
          <div className="flex flex-col gap-2 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2">
              <ShieldCheck size={15} className="mt-0.5 shrink-0 text-success" />
              <p className="label-text leading-relaxed text-muted">{t('settings.backup.undoAvailable')}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setConfirmUndo(true)} disabled={busy != null}>
              <ArrowCounterClockwise size={14} /> {t('settings.backup.undo')}
            </Button>
          </div>
        )}
      </Card>

      <p className="flex gap-2 rounded-[2px] border border-line bg-surface-2/50 px-3.5 py-3 label-text leading-relaxed text-muted">
        <Info size={14} className="mt-0.5 shrink-0" />
        {t('share.installNote')}
      </p>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel icon={<HardDrives size={16} />}>{t('settings.storage.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('settings.storage.heading')}</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            {info?.persisted ? t('settings.storage.locked') : t('settings.storage.notLocked')}
          </p>
          <div className="mt-2 space-y-1.5 label-text text-muted">
            <p className="flex flex-wrap items-center gap-1.5">
              <HardDrives size={13} /> {t('settings.storage.used', { used: formatBytes(info?.usage ?? null) })}
              {info?.quota != null && <span className="text-line">·</span>}
              {info?.quota != null && <span>{t('settings.storage.quota', { quota: formatBytes(info.quota) })}</span>}
              {usagePercent != null && <span className="text-line">·</span>}
              {usagePercent != null && <span>{usagePercent}%</span>}
            </p>
            <p className="flex items-center gap-1.5">
              <ShieldCheck size={13} className={info?.persisted ? 'text-success' : 'text-muted'} />
              {busy === 'persist'
                ? t('settings.storage.locking')
                : info?.persisted
                  ? t('settings.storage.persisted')
                  : t('settings.storage.bestEffort')}
            </p>
          </div>
        </div>
        <div className="px-4 py-4">
          <Button variant="ghost" size="sm" onClick={() => void lockStorage()} disabled={busy != null || info?.persisted}>
            <Database size={14} /> {info?.persisted ? t('settings.storage.lockedButton') : t('settings.storage.lock')}
          </Button>
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel icon={<Monitor size={16} />}>{t('settings.install.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('settings.install.heading')}</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">{t('settings.install.body')}</p>
        </div>
        <div className="px-4 py-4">
          {isStandalone() ? (
            <p className="flex items-center gap-1.5 text-xs text-success">
              <CheckCircle size={15} weight="fill" /> {t('settings.install.installed')}
            </p>
          ) : canInstall ? (
            <Button variant="ghost" size="sm" onClick={() => void install()}>
              <CloudArrowDown size={14} /> {t('settings.install.install')}
            </Button>
          ) : (
            <p className="label-text text-muted">{t('settings.install.manual')}</p>
          )}
        </div>
      </Card>

      <Card className="border-danger/25">
        <div className="px-4 pt-4">
          <h2 className="font-display text-[1.0625rem] text-ink">{t('settings.delete.heading')}</h2>
          <p className="mt-1 label-text leading-relaxed text-muted">{t('settings.delete.body')}</p>
        </div>
        <div className="px-4 py-4">
          <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)} disabled={busy != null}>
            <Trash size={14} /> {t('settings.delete.button')}
          </Button>
        </div>
      </Card>

      </SettingsSection>

      <SettingsSection
        id="privacy"
        title={t('settings.sections.privacy.title')}
        desc={t('settings.sections.privacy.desc')}
        {...sectionProps('privacy')}
      >

        <VoiceSettingsCard />
        <LockSettingsCard />

      </SettingsSection>

      <SettingsSection
        id="about"
        title={t('settings.sections.about.title')}
        desc={t('settings.sections.about.desc')}
        {...sectionProps('about')}
      >

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel icon={<Star size={16} />}>{t('whatsNew.title')}</SectionLabel>
        </div>
        <div className="px-4 py-3">
          <a
            href="#/whatsnew"
            className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-[2px] border border-line px-3 label-text font-medium text-ink transition-colors hover:border-accent/50 hover:text-accent-text"
          >
            {t('whatsNew.history')}
          </a>
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel icon={<GraduationCap size={16} />}>{t('settings.tutorial.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('settings.tutorial.heading')}</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">{t('settings.tutorial.body')}</p>
        </div>
        <div className="flex flex-wrap gap-2 px-4 py-4">
          <Button variant="ghost" size="sm" onClick={() => setTourPreview(true)}>
            <Eye size={14} /> {t('settings.tutorial.preview')}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void updateSettings({ onboardingDone: false })}>
            <BookOpenText size={14} /> {t('settings.tutorial.replay')}
          </Button>
          <a
            href="#/about"
            className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-[2px] border border-line px-3 label-text font-medium text-ink transition-colors hover:border-accent/50 hover:text-accent-text"
          >
            <Info size={14} /> {t('settings.tutorial.about')}
          </a>
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel icon={<Info size={16} />}>{t('settings.aboutCard.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">Tarteeb</h2>
          <p className="mt-1 text-xs text-muted">{t('common.tagline')}</p>
          <p className="mt-2 flex items-center gap-1.5 label-text text-muted">
            <Info size={13} /> {versionLabel()} · {t('settings.aboutCard.version')}
          </p>
        </div>
        <div className="px-4 py-4">
          <LocalNote />
        </div>
      </Card>

      </SettingsSection>

      {tourPreview && <Onboarding preview onDone={() => setTourPreview(false)} />}

      <BackupPreviewDialog
        preview={preview}
        deviceCounts={deviceCounts}
        deviceLastModifiedAt={lastModified ?? null}
        busy={busy === 'import'}
        onClose={() => setPreview(null)}
        onConfirm={() => void handleImport()}
      />

      <ConfirmDialog
        open={confirmUndo}
        onClose={() => setConfirmUndo(false)}
        onConfirm={() => void handleUndo()}
        title={t('settings.confirmUndo.title')}
        body={t('settings.confirmUndo.body')}
        confirmLabel={t('settings.confirmUndo.confirm')}
        tone="danger"
        busy={busy === 'undo'}
      />

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void handleDeleteAll()}
        title={t('settings.confirmDelete.title')}
        body={t('settings.confirmDelete.body')}
        confirmLabel={t('settings.confirmDelete.confirm')}
        tone="danger"
        busy={busy === 'delete'}
      />

      <ConfirmDialog
        open={resetTarget !== null}
        onClose={() => setResetTarget(null)}
        onConfirm={() => resetTarget && void resetSection(resetTarget)}
        title={t('settings.reset.title')}
        body={t('settings.reset.body')}
        confirmLabel={t('settings.reset.button')}
      />
    </div>
  )
}
