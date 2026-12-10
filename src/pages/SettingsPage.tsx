import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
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

type Busy = 'export' | 'import' | 'preview' | 'persist' | 'delete' | 'undo' | null

function countRows(preview: BackupPreview): Array<{ label: string; value: number }> {
  return [
    { label: 'Tasks', value: preview.tasks },
    { label: 'Sessions', value: preview.sessions },
    { label: 'Namaz marks', value: preview.namazLogs },
    { label: 'Accounts', value: preview.accounts },
    { label: 'Subjects', value: preview.subjects },
    { label: 'Attendance', value: preview.attendance },
    { label: 'Recurring tasks', value: preview.recurrences }
  ]
}

export function SettingsPage() {
  const [info, setInfo] = useState<StorageInfo | null>(null)
  const [busy, setBusy] = useState<Busy>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<BackupPreview | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [confirmUndo, setConfirmUndo] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const { updateSettings } = useSettings()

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

  async function lockStorage() {
    setBusy('persist')
    try {
      const ok = await requestPersistence()
      setInfo(await storageInfo())
      flash(ok ? 'Device storage lock ho gaya. Browser ise saaf nahi karega.' : 'Browser ne lock nahi diya. Data phir bhi isi device par hai.')
    } finally {
      setBusy(null)
    }
  }

  async function handleExport() {
    setBusy('export')
    setError('')
    try {
      const filename = await exportBackup()
      flash(`Backup file ban gayi: ${filename}`)
    } catch {
      setError('Backup nahi ban paya. Browser storage aur permissions check karo.')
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
      setError(caught instanceof Error ? caught.message : 'File padhi nahi ja saki. File badal nahi.')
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
        `${result.items} items, ${result.sessions} focus sessions, ${result.namazLogs} namaz marks aur ${result.accounts} accounts import ho gaye. Purana data ka snapshot save hai — ek baar Undo import kar sakte ho.`
      )
      setPreview(null)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Import fail ho gaya. Purana data waisa hi hai.')
    } finally {
      setBusy(null)
    }
  }

  async function handleUndo() {
    setBusy('undo')
    try {
      const result = await undoImport()
      flash(`Undo ho gaya. ${result.items} items wapas aa gaye.`)
      setConfirmUndo(false)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Undo nahi ho paya.')
      setConfirmUndo(false)
    } finally {
      setBusy(null)
    }
  }

  async function handleDeleteAll() {
    setBusy('delete')
    try {
      await deleteAllData()
      flash('Sab data delete ho gaya.')
      setConfirmDelete(false)
    } catch {
      setError('Data delete nahi ho paya. Dobara koshish karo.')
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
          <SectionLabel>Aapka data</SectionLabel>
          <h2 className="mt-2 font-display text-[20px] leading-tight">Sirf isi device par</h2>
          <p className="mt-2 text-[12px] leading-relaxed text-muted">
            Koi login nahi, koi cloud nahi, koi analytics nahi. Tarteeb ka data aapke browser ki IndexedDB me rehta
            hai. Device badle to Export/Import karna.
          </p>
        </div>
        <div className="mt-4 grid grid-cols-3 divide-x divide-y divide-line border-t border-line text-center">
          <div className="px-2 py-3">
            <p className="font-display text-lg text-ink">{itemCount}</p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Items</p>
          </div>
          <div className="px-2 py-3">
            <p className="font-display text-lg text-ink">{tickCount}</p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Ticks</p>
          </div>
          <div className="px-2 py-3">
            <p className="font-display text-lg text-ink">{sessionCount}</p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Sessions</p>
          </div>
          <div className="px-2 py-3">
            <p className="font-display text-lg text-ink">{namazCount}</p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Namaz</p>
          </div>
          <div className="px-2 py-3">
            <p className="font-display text-lg text-ink">{accountCount}</p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Accounts</p>
          </div>
          <div className="px-2 py-3">
            <p className="font-display text-lg text-ink">{subjectCount}</p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Subjects</p>
          </div>
          <div className="px-2 py-3">
            <p className="font-display text-lg text-ink">{attendanceCount}</p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Attendance</p>
          </div>
          <div className="px-2 py-3">
            <p className="font-display text-lg text-ink">{recurrenceCount}</p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Recurring</p>
          </div>
          <div className="px-2 py-3">
            <p className="font-display text-lg text-ink">{lastBackup ? 'OK' : '—'}</p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Backup</p>
          </div>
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
          <SectionLabel>Backup</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">JSON file, aapke paas</h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
            Last backup: <span className="text-ink">{relativeBackupLabel(lastBackup ?? null)}</span>. Reminder 14 din
            se purana backup hone par aata hai.
          </p>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            Backup me namaz marks, accounts ke emails aur notes bhi honge. File ko safe jagah rakho.
          </p>
        </div>
        <div className="flex flex-col gap-2 px-4 py-4 sm:flex-row">
          <Button className="flex-1" onClick={() => void handleExport()} disabled={busy != null}>
            <DownloadSimple size={16} /> {busy === 'export' ? 'Export ho raha…' : 'Export backup'}
          </Button>
          <Button variant="ghost" className="flex-1" onClick={() => fileRef.current?.click()} disabled={busy != null}>
            <UploadSimple size={16} /> {busy === 'preview' ? 'Check ho raha…' : 'Import backup'}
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
              <p className="text-[11px] leading-relaxed text-muted">
                Import se pehle ka snapshot safe hai. Ek baar undo kar sakte ho.
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setConfirmUndo(true)} disabled={busy != null}>
              <ArrowCounterClockwise size={14} /> Undo import
            </Button>
          </div>
        )}
      </Card>

      <DeskSettingsCard />

      <FocusSettings />

      <NamazSettingsCard />

      <RemindersSettingsCard />

      <AcademicsSettingsCard />

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>Device storage</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">Browser se lock karwao</h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
            {info?.persisted
              ? 'Storage locked hai. Browser kam jagah par bhi ise delete nahi karega.'
              : 'Storage abhi locked nahi hai. Lock karne se data delete hone ka risk kam hota hai.'}
          </p>
          <div className="mt-2 space-y-1.5 text-[11px] text-muted">
            <p className="flex items-center gap-1.5">
              <HardDrives size={13} /> {formatBytes(info?.usage ?? null)} used
              {info?.quota != null && <span className="text-line">·</span>}
              {info?.quota != null && <span>{formatBytes(info.quota)} available quota</span>}
              {usagePercent != null && <span className="text-line">·</span>}
              {usagePercent != null && <span>{usagePercent}%</span>}
            </p>
            <p className="flex items-center gap-1.5">
              <ShieldCheck size={13} className={info?.persisted ? 'text-success' : 'text-muted'} />
              {busy === 'persist' ? 'lock ho raha…' : info?.persisted ? 'Persisted — browser ne lock diya' : 'Best effort — lock nahi diya'}
            </p>
          </div>
        </div>
        <div className="px-4 py-4">
          <Button variant="ghost" size="sm" onClick={() => void lockStorage()} disabled={busy != null || info?.persisted}>
            <Database size={14} /> {info?.persisted ? 'Storage locked hai' : 'Storage lock karo'}
          </Button>
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>Install</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">Home screen par rakho</h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
            Offline bhi chalega. Browser ke menu se “Install app” ya “Add to Home screen” chunno.
          </p>
        </div>
        <div className="px-4 py-4">
          {isStandalone() ? (
            <p className="flex items-center gap-1.5 text-[12px] text-success">
              <CheckCircle size={15} weight="fill" /> App install hai.
            </p>
          ) : canInstall ? (
            <Button variant="ghost" size="sm" onClick={() => void install()}>
              <CloudArrowDown size={14} /> Install karo
            </Button>
          ) : (
            <p className="text-[11px] text-muted">Browser menu → Add to Home screen.</p>
          )}
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>Tutorial</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">Pehli baat dobara</h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
            Data, backup aur install ke teen chhote cards dobara dekho.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 px-4 py-4">
          <Button variant="ghost" size="sm" onClick={() => void updateSettings({ onboardingDone: false })}>
            <BookOpenText size={14} /> Tutorial dobara dekho
          </Button>
          <a
            href="#/about"
            className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-line px-3 text-[13px] font-medium text-ink transition-colors hover:border-accent/50 hover:text-accent"
          >
            <Info size={14} /> About / Privacy
          </a>
        </div>
      </Card>

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>About</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">Tarteeb</h2>
          <p className="mt-1 text-[12px] text-muted">tarteeb se sukoon</p>
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted">
            <Info size={13} /> Phase 5 · v5.0.0 · local-first
          </p>
        </div>
        <div className="px-4 py-4">
          <LocalNote />
        </div>
      </Card>

      <Card className="border-danger/25">
        <div className="px-4 pt-4">
          <h2 className="font-display text-[17px] text-ink">Sab kuch mitana?</h2>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            Saare items, habits, logs, focus sessions, namaz marks aur accounts delete ho jayenge. Pehle backup
            bana lo.
          </p>
        </div>
        <div className="px-4 py-4">
          <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)} disabled={busy != null}>
            <Trash size={14} /> Delete all data
          </Button>
        </div>
      </Card>

      <Modal
        open={preview != null}
        onClose={() => setPreview(null)}
        title="Import preview"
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
                File: <span className="text-ink">{preview.fileName}</span>
              </p>
              <p>
                Schema v{preview.schemaVersion}
                {preview.legacy ? ' (purana backup, safe import)' : ''} ·{' '}
                {new Date(preview.exportedAt).toLocaleString()}
              </p>
              <p>Total items: {preview.items} · Habit ticks: {preview.habitLogs}</p>
            </div>
            <p className="border border-danger/30 bg-danger/[0.06] px-3 py-2 text-[11px] leading-relaxed text-ink">
              Import abhi ka data replace karega. Pehle snapshot save hota hai, isliye ek baar Undo import chalega.
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="ghost" onClick={() => setPreview(null)} disabled={busy === 'import'}>
                Nahi, wapas
              </Button>
              <Button onClick={() => void handleImport()} disabled={busy === 'import'}>
                {busy === 'import' ? 'Import ho raha…' : 'Haan, import karo'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={confirmUndo}
        onClose={() => setConfirmUndo(false)}
        onConfirm={() => void handleUndo()}
        title="Import undo karein?"
        body="Import se pehle wala snapshot wapas aa jayega. Abhi ka imported data chala jayega. Yeh sirf ek baar chalega."
        confirmLabel="Haan, undo karo"
        tone="danger"
        busy={busy === 'undo'}
      />

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void handleDeleteAll()}
        title="Sab data delete?"
        body="Saare items, habits, focus sessions, namaz marks, accounts aur done log hamesha ke liye chale jayenge. Backup ke bina wapas nahi aayenge."
        confirmLabel="Haan, sab delete"
        tone="danger"
        busy={busy === 'delete'}
      />
    </div>
  )
}
