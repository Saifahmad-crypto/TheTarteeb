import { useEffect, useRef, useState, type DragEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import {
  ArrowCounterClockwise,
  DownloadSimple,
  FolderOpen,
  Info,
  LockSimple,
  ShieldCheck,
  UploadSimple,
  WarningCircle
} from '@phosphor-icons/react'
import { useSettings } from '../hooks/useSettings'
import {
  autoBackupSupported,
  getAutoBackupPermission,
  pickAutoBackupFolder,
  runAutoBackupNow
} from '../lib/autoBackup'
import { db } from '../db/db'
import { getMeta } from '../db/actions'
import {
  exportBackup,
  exportEncryptedBackup,
  hasImportSnapshot,
  importBackup,
  previewBackup,
  undoImport,
  type BackupPreview
} from '../lib/backup'
import { isEncryptedBackupText } from '../lib/cryptoBackup'
import { parseTasksCsv } from '../lib/csvImport'
import { addItem } from '../db/actions'
import { Modal } from '../components/ui/Modal'
import { inputClass } from '../components/ui/Input'
import { relativeBackupLabel } from '../lib/dates'
import { userMessage } from '../lib/errors'
import { Card, SectionLabel } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { BackupPreviewDialog, type DeviceCounts } from '../components/backup/BackupPreviewDialog'
import { ShareBackupButton } from '../components/backup/ShareBackupButton'
import { cn } from '../lib/cn'
import { isDemoMode } from '../lib/demo'

type Busy = 'export' | 'preview' | 'import' | 'undo' | null

const EMPTY_COUNTS: DeviceCounts = {
  tasks: 0,
  sessions: 0,
  namazLogs: 0,
  subjects: 0,
  accounts: 0
}

function AutoBackupCard() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const [folderName, setFolderName] = useState<string | null>(null)
  const [permState, setPermState] = useState<string>('granted')
  const lastAuto = useLiveQuery(() => getMeta('lastAutoBackupAt'), [])
  const supported = autoBackupSupported()

  useEffect(() => {
    if (!settings.autoBackupEnabled) return
    let cancelled = false
    void getAutoBackupPermission().then((state) => {
      if (!cancelled) setPermState(state)
    })
    return () => {
      cancelled = true
    }
  }, [settings.autoBackupEnabled])

  const [backupMsg, setBackupMsg] = useState('')

  async function choose() {
    try {
      const name = await pickAutoBackupFolder()
      if (name) {
        setFolderName(name)
        await updateSettings({ autoBackupEnabled: true })
      }
    } catch {
      // Picker cancelled or permission denied.
    }
  }

  async function backupNow() {
    const ok = await runAutoBackupNow(true)
    setBackupMsg(ok ? t('backup.auto.backupNowDone') : t('backup.auto.backupNowFail'))
  }

  return (
    <Card>
      <div className="px-4 pb-4 pt-4">
        <SectionLabel>{t('backup.auto.title')}</SectionLabel>
        <h2 className="mt-2 font-display text-[1.25rem] leading-tight">{t('backup.auto.title')}</h2>
        {supported ? (
          <>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t('backup.auto.body')}</p>
            {settings.autoBackupEnabled && permState === 'prompt' && (
              <p className="mt-2 label-text leading-relaxed text-warning" role="status">
                {t('backup.auto.needsPermission')}
              </p>
            )}
            {folderName && (
              <p className="mt-2 label-text text-muted">{t('backup.auto.folder', { name: folderName })}</p>
            )}
            {lastAuto && (
              <p className="mt-1 label-text text-muted">
                {t('backup.auto.last', { label: relativeBackupLabel(lastAuto) })}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="ghost" size="sm" onClick={() => void choose()}>
                <FolderOpen size={14} /> {t('backup.auto.choose')}
              </Button>
              {settings.autoBackupEnabled ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void updateSettings({ autoBackupEnabled: false })}
                >
                  {t('backup.auto.turnOff')}
                </Button>
              ) : (
                folderName && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void updateSettings({ autoBackupEnabled: true })}
                  >
                    {t('backup.auto.turnOn')}
                  </Button>
                )
              )}
              {settings.autoBackupEnabled && (
                <Button variant="ghost" size="sm" onClick={() => void backupNow()}>
                  <DownloadSimple size={14} /> {t('backup.auto.backupNow')}
                </Button>
              )}
            </div>
            {backupMsg && (
              <p className="mt-2 label-text text-muted" role="status">{backupMsg}</p>
            )}
          </>
        ) : (
          <p className="mt-2 text-sm leading-relaxed text-muted">{t('backup.auto.unsupported')}</p>
        )}
      </div>
    </Card>
  )
}

export function BackupPage() {
  const { t } = useTranslation()
  const [busy, setBusy] = useState<Busy>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<BackupPreview | null>(null)
  const [confirmUndo, setConfirmUndo] = useState(false)
  const [dragging, setDragging] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const csvRef = useRef<HTMLInputElement>(null)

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
  }, []) ?? EMPTY_COUNTS

  function flash(text: string) {
    setMessage(text)
    setError('')
  }

  async function handleDownload() {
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

  const [encExportOpen, setEncExportOpen] = useState(false)
  const [encPassword, setEncPassword] = useState('')
  const [encImportFile, setEncImportFile] = useState<File | null>(null)
  const [encError, setEncError] = useState('')
  const encBusy = busy === 'export' || busy === 'preview'

  async function handlePickFile(file: File) {
    setBusy('preview')
    setError('')
    setPreview(null)
    try {
      const text = await file.text().catch(() => '')
      if (isEncryptedBackupText(text)) {
        setEncImportFile(file)
        setEncPassword('')
        setEncError('')
        setBusy(null)
        return
      }
      setPreview(await previewBackup(file))
    } catch (caught) {
      setError(userMessage(caught, 'errors.backupRead'))
    } finally {
      setBusy(null)
    }
  }

  async function handleEncryptedExport() {
    if (encPassword.length < 4) {
      setEncError(t('backup.encrypted.tooShort'))
      return
    }
    setBusy('export')
    setEncError('')
    try {
      const filename = await exportEncryptedBackup(encPassword)
      setEncExportOpen(false)
      flash(t('settings.messages.exportOk', { filename }))
    } catch {
      setEncError(t('settings.messages.exportFail'))
    } finally {
      setBusy(null)
    }
  }

  async function handleEncryptedImport() {
    if (!encImportFile) return
    setBusy('preview')
    setEncError('')
    try {
      setPreview(await previewBackup(encImportFile, encPassword))
      setImportPassword(encPassword)
      setEncImportFile(null)
    } catch (caught) {
      setEncError(userMessage(caught, 'errors.backupPasswordWrong'))
    } finally {
      setBusy(null)
    }
  }

  const [importPassword, setImportPassword] = useState('')

  async function handleImport() {
    if (!preview) return
    setBusy('import')
    try {
      const result = await importBackup(preview.file, importPassword || undefined)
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

  const [pendingCsv, setPendingCsv] = useState<ReturnType<typeof parseTasksCsv> | null>(null)

  async function handleCsvFile(file: File) {
    setError('')
    try {
      const rows = parseTasksCsv(await file.text())
      if (rows.length === 0) {
        setError(t('backup.csv.empty'))
        return
      }
      setPendingCsv(rows)
    } catch {
      setError(t('backup.csv.fail'))
    }
  }

  async function confirmCsvImport() {
    if (!pendingCsv) return
    const rows = pendingCsv
    setBusy('import')
    setError('')
    try {
      const projects = await db.items.where('kind').equals('project').toArray()
      const projectIdByTitle = new Map(
        projects.map((p) => [p.title.trim().toLowerCase(), p.id ?? -1])
      )
      let imported = 0
      let duplicates = 0
      const allItems = await db.items.toArray()
      const seen = new Set(
        allItems.map(
          (i) => `${i.title.trim().toLowerCase()}|${i.dueDate ?? ''}|${i.projectId ?? ''}`
        )
      )
      for (const row of rows) {
        let projectId: number | null = null
        if (row.projectTitle) {
          const key = row.projectTitle.trim().toLowerCase()
          projectId = projectIdByTitle.get(key) ?? null
          if (projectId == null) {
            projectId = await addItem('project', row.projectTitle, { nextStep: row.title })
            projectIdByTitle.set(key, projectId)
          }
        }
        const dupKey = `${row.title.trim().toLowerCase()}|${row.dueDate ?? ''}|${projectId ?? ''}`
        if (seen.has(dupKey)) {
          duplicates++
          continue
        }
        seen.add(dupKey)
        if (row.dueDate) {
          await addItem('deadline', row.title, {
            projectId,
            dueDate: row.dueDate,
            note: row.note || undefined
          })
        } else {
          await addItem('task', row.title, {
            projectId,
            note: row.note || undefined
          })
        }
        imported++
      }
      setPendingCsv(null)
      flash(
        t('backup.csv.ok', { count: imported }) +
          (duplicates > 0 ? t('backup.csv.skippedPart', { count: duplicates }) : '')
      )
    } catch {
      setError(t('backup.csv.fail'))
    } finally {
      setBusy(null)
    }
  }

  async function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer.files?.[0]
    if (file) await handlePickFile(file)
  }

  // Backup actions are disabled in demo: they only ever touch real data.
  if (isDemoMode()) {
    return (
      <div className="space-y-5">
        <Card>
          <div className="px-4 pb-4 pt-4">
            <SectionLabel>{t('backup.section')}</SectionLabel>
            <h2 className="mt-2 font-display text-[1.25rem] leading-tight">{t('demo.disabledTitle')}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t('demo.disabledBody')}</p>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>{t('backup.section')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.25rem] leading-tight">{t('backup.heading')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">{t('backup.body')}</p>
          <p className="mt-2 text-sm leading-relaxed text-ink">
            {t('backup.last', { label: relativeBackupLabel(lastBackup ?? null) })}
          </p>
        </div>

        <div className="mt-4 grid gap-2 px-4 sm:grid-cols-2">
          <ShareBackupButton className="sm:col-span-2" />
          <Button variant="ghost" onClick={() => void handleDownload()} disabled={busy != null}>
            <DownloadSimple size={16} />
            {busy === 'export' ? t('settings.backup.exporting') : t('backup.download')}
          </Button>
          <Button variant="ghost" onClick={() => fileRef.current?.click()} disabled={busy != null}>
            <UploadSimple size={16} />
            {busy === 'preview' ? t('settings.backup.checking') : t('backup.import')}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setEncPassword('')
              setEncError('')
              setEncExportOpen(true)
            }}
            disabled={busy != null}
          >
            <LockSimple size={16} />
            {t('backup.encrypted.exportButton')}
          </Button>
          <Button variant="ghost" onClick={() => csvRef.current?.click()} disabled={busy != null}>
            <UploadSimple size={16} />
            {t('backup.csv.button')}
          </Button>
          <input
            ref={csvRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null
              if (file) void handleCsvFile(file)
              event.target.value = ''
            }}
          />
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

        <div
          className={cn(
            'mx-4 mt-2 rounded-[2px] border border-dashed px-4 py-4 text-center transition-colors',
            dragging ? 'border-accent bg-accent-soft/50' : 'border-line bg-surface-2/40'
          )}
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => void handleDrop(event)}
        >
          <p className="text-sm text-ink">{t('backup.drop')}</p>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={busy != null}
            className="mt-1 label-text text-accent-text underline underline-offset-4 focus-ring disabled:opacity-50"
          >
            {t('backup.chooseFile')}
          </button>
        </div>

        {message && (
          <p className="mx-4 mt-3 label-text leading-relaxed text-success" role="status" aria-live="polite">
            {message}
          </p>
        )}
        {error && (
          <p className="mx-4 mt-3 flex items-start gap-2 label-text leading-relaxed text-danger" role="alert">
            <WarningCircle size={16} className="mt-0.5 shrink-0" weight="fill" />
            {error}
          </p>
        )}

        {undoAvailable && (
          <div className="mt-4 flex flex-col gap-2 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2">
              <ShieldCheck size={16} className="mt-0.5 shrink-0 text-success" />
              <p className="label-text leading-relaxed text-muted">{t('settings.backup.undoAvailable')}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setConfirmUndo(true)} disabled={busy != null}>
              <ArrowCounterClockwise size={14} /> {t('settings.backup.undo')}
            </Button>
          </div>
        )}
      </Card>

      <AutoBackupCard />

      <p className="flex gap-2 rounded-[2px] border border-line bg-surface-2/50 px-3.5 py-3 label-text leading-relaxed text-muted">
        <Info size={15} className="mt-0.5 shrink-0" />
        {t('backup.privacyBody')}
      </p>

      <p className="flex gap-2 rounded-[2px] border border-line bg-surface-2/50 px-3.5 py-3 label-text leading-relaxed text-muted">
        <Info size={15} className="mt-0.5 shrink-0" />
        {t('settings.lock.backupNote')}
      </p>

      <p className="flex gap-2 rounded-[2px] border border-line bg-surface-2/50 px-3.5 py-3 label-text leading-relaxed text-muted">
        <Info size={15} className="mt-0.5 shrink-0" />
        {t('backup.notesLine')}
      </p>

      <p className="flex gap-2 rounded-[2px] border border-line bg-surface-2/50 px-3.5 py-3 label-text leading-relaxed text-muted">
        <Info size={15} className="mt-0.5 shrink-0" />
        {t('money.backupWarning')}
      </p>

      <Card>
        <div className="px-4 py-4">
          <SectionLabel>{t('backup.moveSection')}</SectionLabel>
          <h2 className="mt-2 font-display text-[1.25rem] leading-tight">{t('backup.moveHeading')}</h2>
          <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-ink">
            <li className="flex gap-2.5">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent-text">1</span>
              {t('backup.step1')}
            </li>
            <li className="flex gap-2.5">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent-text">2</span>
              {t('backup.step2')}
            </li>
            <li className="flex gap-2.5">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-semibold text-accent-text">3</span>
              {t('backup.step3')}
            </li>
          </ol>
          <p className="mt-3 border-t border-line pt-3 label-text leading-relaxed text-muted">
            {t('backup.notSync')}
          </p>
        </div>
      </Card>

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

      <Modal open={pendingCsv != null} onClose={() => setPendingCsv(null)} title={t('backup.csv.button')}>
        <div className="space-y-3">
          <p className="text-sm leading-relaxed text-muted">{t('backup.csv.previewBody')}</p>
          {pendingCsv && (
            <ul className="max-h-56 space-y-1 overflow-y-auto">
              {pendingCsv.slice(0, 12).map((row, index) => (
                <li key={index} className="label-text text-ink">
                  {row.title}
                  {row.dueDate ? ` · ${row.dueDate}` : ''}
                  {row.projectTitle ? ` · ${row.projectTitle}` : ''}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" type="button" onClick={() => setPendingCsv(null)}>
              {t('common.cancel')}
            </Button>
            <Button type="button" disabled={busy != null} onClick={() => void confirmCsvImport()}>
              {t('backup.csv.confirm', { count: pendingCsv?.length ?? 0 })}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal open={encExportOpen} onClose={() => setEncExportOpen(false)} title={t('backup.encrypted.exportTitle')}>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void handleEncryptedExport()
          }}
          className="space-y-3"
        >
          <p className="text-sm leading-relaxed text-muted">{t('backup.encrypted.exportBody')}</p>
          <label className="block">
            <span className="label-text text-ink">{t('backup.encrypted.password')}</span>
            <input
              type="password"
              autoComplete="new-password"
              value={encPassword}
              onChange={(event) => setEncPassword(event.target.value)}
              className={inputClass('mt-1.5 h-12')}
              aria-label={t('backup.encrypted.password')}
            />
          </label>
          {encPassword.length > 0 &&
            (encPassword.length < 8 ||
              /^\d+$/.test(encPassword) ||
              /^(\d)\1+$/.test(encPassword)) && (
              <p className="label-text leading-relaxed text-warning" role="status">
                {t('backup.encrypted.strengthHint')}
              </p>
            )}
          {encError && (
            <p className="label-text leading-relaxed text-danger" role="alert">{encError}</p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" type="button" onClick={() => setEncExportOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={encBusy}>
              <LockSimple size={14} /> {t('backup.encrypted.encrypt')}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={encImportFile != null}
        onClose={() => setEncImportFile(null)}
        title={t('backup.encrypted.importTitle')}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void handleEncryptedImport()
          }}
          className="space-y-3"
        >
          <p className="text-sm leading-relaxed text-muted">{t('backup.encrypted.importBody')}</p>
          <label className="block">
            <span className="label-text text-ink">{t('backup.encrypted.password')}</span>
            <input
              type="password"
              autoComplete="current-password"
              value={encPassword}
              onChange={(event) => setEncPassword(event.target.value)}
              className={inputClass('mt-1.5 h-12')}
              aria-label={t('backup.encrypted.password')}
            />
          </label>
          {encError && (
            <p className="label-text leading-relaxed text-danger" role="alert">{encError}</p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" type="button" onClick={() => setEncImportFile(null)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={encBusy}>
              <LockSimple size={14} /> {t('backup.encrypted.unlock')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
