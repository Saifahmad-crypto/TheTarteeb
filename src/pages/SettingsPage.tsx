import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import {
  ArrowCounterClockwise,
  BookOpenText,
  CheckCircle,
  CloudArrowDown,
  Database,
  DownloadSimple,
  HardDrives,
  Info,
  ShieldCheck,
  Trash,
  UploadSimple,
  WarningCircle
} from '@phosphor-icons/react'
import { db } from '../db/db'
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
import { formatBytes, isStandalone, requestPersistence, storageInfo, type StorageInfo } from '../lib/storage'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { useSettings } from '../hooks/useSettings'
import { setLanguage } from '../i18n'
import type { AppLanguage, ThemePreference } from '../types'
import { Card, SectionLabel } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { Modal } from '../components/ui/Modal'
import { FocusSettings } from '../components/settings/FocusSettings'
import { DeskSettingsCard } from '../components/settings/DeskSettingsCard'
import { NamazSettingsCard } from '../features/namaz/NamazSettingsCard'
import { RemindersSettingsCard } from '../features/reminders/RemindersSettingsCard'
import { LocalNote } from './HomePage'
import { AcademicsSettingsCard } from '../components/settings/AcademicsSettingsCard'
import { AcademicsRemindersCard } from '../components/settings/AcademicsRemindersCard'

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

export function SettingsPage() {
  const { t } = useTranslation()
  const [info, setInfo] = useState<StorageInfo | null>(null)
  const [busy, setBusy] = useState<Busy>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<BackupPreview | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [confirmUndo, setConfirmUndo] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const { settings, updateSettings } = useSettings()

  function countRows(backup: BackupPreview): Array<{ label: string; value: number }> {
    return [
      { label: t('settings.preview.tasks'), value: backup.tasks },
      { label: t('settings.preview.sessions'), value: backup.sessions },
      { label: t('settings.preview.namaz'), value: backup.namazLogs },
      { label: t('settings.preview.accounts'), value: backup.accounts },
      { label: t('settings.preview.subjects'), value: backup.subjects },
      { label: t('settings.preview.attendance'), value: backup.attendance },
      { label: t('settings.preview.recurring'), value: backup.recurrences }
    ]
  }

  const itemCount = useLiveQuery(() => db.items.count(), []) ?? 0
  const tickCount = useLiveQuery(() => db.habitLogs.count(), []) ?? 0
  const sessionCount = useLiveQuery(() => db.sessions.count(), []) ?? 0
  const namazCount = useLiveQuery(() => db.namazLogs.count(), []) ?? 0
  const accountCount = useLiveQuery(() => db.accounts.count(), []) ?? 0
  const subjectCount = useLiveQuery(() => db.subjects.count(), []) ?? 0
  const attendanceCount = useLiveQuery(() => db.attendance.count(), []) ?? 0
  const recurrenceCount = useLiveQuery(() => db.recurrences.count(), []) ?? 0
  const lastBackup = useLiveQuery(() => getMeta('lastBackupAt'), [])
  const undoAvailable = useLiveQuery(() => hasImportSnapshot(), []) ?? false
  const { canInstall, install } = useInstallPrompt()

  useEffect(() => {
    void storageInfo().then(setInfo)
  }, [])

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
      setError(caught instanceof Error ? caught.message : t('errors.backupRead'))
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
      setError(caught instanceof Error ? caught.message : t('settings.messages.importFail'))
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
      setError(caught instanceof Error ? caught.message : t('settings.messages.undoFail'))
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
    <div className="space-y-4">
      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('settings.language.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[20px] leading-tight">{t('settings.language.heading')}</h2>
          <p className="mt-2 text-[12px] leading-relaxed text-muted">{t('settings.language.body')}</p>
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
                className={`focus-ring flex items-center justify-between gap-3 rounded-[3px] border px-4 py-3 text-left transition-colors ${
                  active ? 'border-accent bg-accent-soft/60 text-ink' : 'border-line text-ink hover:border-accent/40'
                }`}
              >
                <span>
                  <span className="block text-[14px] font-medium">{t(option.labelKey)}</span>
                  <span className="mt-0.5 block text-[11px] text-muted">{t(option.hintKey)}</span>
                </span>
                {active && <span className="text-[10px] uppercase tracking-[0.14em] text-accent-text">{t('settings.language.active')}</span>}
              </button>
            )
          })}
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('settings.theme.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[20px] leading-tight">{t('settings.theme.heading')}</h2>
          <p className="mt-2 text-[12px] leading-relaxed text-muted">{t('settings.theme.body')}</p>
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
                  className={`focus-ring h-10 rounded-xs border text-[13px] font-medium transition-colors ${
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
          <p className="mt-2 text-[11px] leading-relaxed text-muted">{t('settings.theme.hint')}</p>
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('settings.data.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[20px] leading-tight">{t('settings.data.heading')}</h2>
          <p className="mt-2 text-[12px] leading-relaxed text-muted">{t('settings.data.body')}</p>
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
              <p className="text-[10px] uppercase tracking-[0.16em] text-muted">{row.label}</p>
            </div>
          ))}
        </div>
      </Card>

      {message && (
        <div className="flex items-start gap-2 rounded-[2px] border border-success/35 bg-success/[0.07] px-3 py-2.5 text-[12px] text-ink" role="status">
          <CheckCircle size={16} className="mt-0.5 shrink-0 text-success" />
          {message}
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-[2px] border border-danger/35 bg-danger/[0.07] px-3 py-2.5 text-[12px] text-ink" role="alert">
          <WarningCircle size={16} className="mt-0.5 shrink-0 text-danger" weight="fill" />
          {error}
        </div>
      )}

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('settings.backup.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">{t('settings.backup.heading')}</h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
            {t('settings.backup.last', { label: relativeBackupLabel(lastBackup ?? null) })}
          </p>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">{t('settings.backup.note')}</p>
        </div>
        <div className="flex flex-col gap-2 px-4 py-4 sm:flex-row">
          <Button className="flex-1" onClick={() => void handleExport()} disabled={busy != null}>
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
        {undoAvailable && (
          <div className="flex flex-col gap-2 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2">
              <ShieldCheck size={15} className="mt-0.5 shrink-0 text-success" />
              <p className="text-[11px] leading-relaxed text-muted">{t('settings.backup.undoAvailable')}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setConfirmUndo(true)} disabled={busy != null}>
              <ArrowCounterClockwise size={14} /> {t('settings.backup.undo')}
            </Button>
          </div>
        )}
      </Card>

      <p className="flex gap-2 rounded-[2px] border border-line bg-surface-2/50 px-3.5 py-3 text-[11px] leading-relaxed text-muted">
        <Info size={14} className="mt-0.5 shrink-0" />
        {t('share.installNote')}
      </p>

      <DeskSettingsCard />

      <FocusSettings />

      <NamazSettingsCard />

      <RemindersSettingsCard />

      <AcademicsSettingsCard />

      <AcademicsRemindersCard />

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('settings.storage.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">{t('settings.storage.heading')}</h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
            {info?.persisted ? t('settings.storage.locked') : t('settings.storage.notLocked')}
          </p>
          <div className="mt-2 space-y-1.5 text-[11px] text-muted">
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
          <SectionLabel>{t('settings.install.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">{t('settings.install.heading')}</h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">{t('settings.install.body')}</p>
        </div>
        <div className="px-4 py-4">
          {isStandalone() ? (
            <p className="flex items-center gap-1.5 text-[12px] text-success">
              <CheckCircle size={15} weight="fill" /> {t('settings.install.installed')}
            </p>
          ) : canInstall ? (
            <Button variant="ghost" size="sm" onClick={() => void install()}>
              <CloudArrowDown size={14} /> {t('settings.install.install')}
            </Button>
          ) : (
            <p className="text-[11px] text-muted">{t('settings.install.manual')}</p>
          )}
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('settings.tutorial.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">{t('settings.tutorial.heading')}</h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">{t('settings.tutorial.body')}</p>
        </div>
        <div className="flex flex-wrap gap-2 px-4 py-4">
          <Button variant="ghost" size="sm" onClick={() => void updateSettings({ onboardingDone: false })}>
            <BookOpenText size={14} /> {t('settings.tutorial.replay')}
          </Button>
          <a
            href="#/about"
            className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-line px-3 text-[13px] font-medium text-ink transition-colors hover:border-accent/50 hover:text-accent-text"
          >
            <Info size={14} /> {t('settings.tutorial.about')}
          </a>
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('settings.aboutCard.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">Tarteeb</h2>
          <p className="mt-1 text-[12px] text-muted">{t('common.tagline')}</p>
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted">
            <Info size={13} /> {t('settings.aboutCard.version')}
          </p>
        </div>
        <div className="px-4 py-4">
          <LocalNote />
        </div>
      </Card>

      <Card className="border-danger/25">
        <div className="px-4 pt-4">
          <h2 className="font-display text-[17px] text-ink">{t('settings.delete.heading')}</h2>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">{t('settings.delete.body')}</p>
        </div>
        <div className="px-4 py-4">
          <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)} disabled={busy != null}>
            <Trash size={14} /> {t('settings.delete.button')}
          </Button>
        </div>
      </Card>

      <Modal
        open={preview != null}
        onClose={() => setPreview(null)}
        title={t('settings.preview.title')}
        subtitle={preview?.fileName}
      >
        {preview && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {countRows(preview).map((row) => (
                <div key={row.label} className="rounded-[2px] border border-line px-3 py-2.5">
                  <p className="font-display text-xl leading-none text-ink">{row.value}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-muted">{row.label}</p>
                </div>
              ))}
            </div>
            <div className="space-y-1 text-[11px] leading-relaxed text-muted">
              <p>
                {t('settings.preview.file')} <span className="text-ink">{preview.fileName}</span>
              </p>
              <p>
                {t('settings.preview.schema', { version: preview.schemaVersion })}
                {preview.legacy ? t('settings.preview.legacy') : ''} ·{' '}
                {new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(
                  new Date(preview.exportedAt)
                )}
              </p>
              <p>{t('settings.preview.totalItems', { items: preview.items, ticks: preview.habitLogs })}</p>
            </div>
            <p className="border border-danger/30 bg-danger/[0.06] px-3 py-2 text-[11px] leading-relaxed text-ink">
              {t('settings.preview.warning')}
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="ghost" onClick={() => setPreview(null)} disabled={busy === 'import'}>
                {t('settings.preview.cancel')}
              </Button>
              <Button onClick={() => void handleImport()} disabled={busy === 'import'}>
                {busy === 'import' ? t('settings.preview.importing') : t('settings.preview.confirm')}
              </Button>
            </div>
          </div>
        )}
      </Modal>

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
    </div>
  )
}
