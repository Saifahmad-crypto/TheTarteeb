import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  CheckCircle,
  CloudArrowDown,
  Database,
  DownloadSimple,
  HardDrives,
  Info,
  Trash,
  UploadSimple
} from '@phosphor-icons/react'
import { db } from '../db/db'
import { deleteAllData, getMeta } from '../db/actions'
import { exportBackup, importBackup } from '../lib/backup'
import { relativeBackupLabel } from '../lib/dates'
import { formatBytes, isStandalone, requestPersistence, storageInfo, type StorageInfo } from '../lib/storage'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { Card, SectionLabel } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { FocusSettings } from '../components/settings/FocusSettings'
import { DeskSettingsCard } from '../components/settings/DeskSettingsCard'
import { NamazSettingsCard } from '../features/namaz/NamazSettingsCard'
import { RemindersSettingsCard } from '../features/reminders/RemindersSettingsCard'
import { LocalNote } from './HomePage'

export function SettingsPage() {
  const [info, setInfo] = useState<StorageInfo | null>(null)
  const [busy, setBusy] = useState<'export' | 'import' | 'persist' | 'delete' | null>(null)
  const [message, setMessage] = useState('')
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const itemCount = useLiveQuery(() => db.items.count(), []) ?? 0
  const tickCount = useLiveQuery(() => db.habitLogs.count(), []) ?? 0
  const sessionCount = useLiveQuery(() => db.sessions.count(), []) ?? 0
  const namazCount = useLiveQuery(() => db.namazLogs.count(), []) ?? 0
  const accountCount = useLiveQuery(() => db.accounts.count(), []) ?? 0
  const lastBackup = useLiveQuery(() => getMeta('lastBackupAt'), [])
  const { canInstall, install } = useInstallPrompt()

  useEffect(() => {
    void storageInfo().then(setInfo)
  }, [])

  async function lockStorage() {
    setBusy('persist')
    const ok = await requestPersistence()
    setInfo(await storageInfo())
    setBusy(null)
    setMessage(ok ? 'Device storage lock ho gaya. Browser ise saaf nahi karega.' : 'Browser ne lock nahi diya. Data phir bhi isi device par hai.')
  }

  async function handleExport() {
    setBusy('export')
    setMessage('')
    try {
      const filename = await exportBackup()
      setMessage(`Backup file ban gayi: ${filename}`)
    } catch {
      setMessage('Backup nahi ban paya. Dobara koshish karo.')
    } finally {
      setBusy(null)
    }
  }

  async function handleImport() {
    if (!pendingFile) return
    setBusy('import')
    try {
      const result = await importBackup(pendingFile)
      setMessage(
        `${result.items} items, ${result.sessions} focus sessions, ${result.namazLogs} namaz marks aur ${result.accounts} accounts import ho gaye. Purana data replace ho gaya.`
      )
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Import fail ho gaya.')
    } finally {
      setBusy(null)
      setPendingFile(null)
    }
  }

  async function handleDeleteAll() {
    setBusy('delete')
    await deleteAllData()
    setBusy(null)
    setConfirmDelete(false)
    setMessage('Sab data delete ho gaya.')
  }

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
            <p className="font-display text-lg text-ink">{lastBackup ? 'OK' : '—'}</p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Backup</p>
          </div>
        </div>
      </Card>

      {message && (
        <div className="flex items-start gap-2 rounded-[2px] border border-success/35 bg-success/[0.07] px-3 py-2.5 text-[12px] text-ink">
          <CheckCircle size={16} className="mt-0.5 shrink-0 text-success" />
          {message}
        </div>
      )}

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>Backup</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">JSON file, aapke paas</h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
            {relativeBackupLabel(lastBackup ?? null)}. Reminder har 2 hafte me aata hai.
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
            <UploadSimple size={16} /> Import backup
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null
              if (file) setPendingFile(file)
              event.target.value = ''
            }}
          />
        </div>
      </Card>

      <DeskSettingsCard />

      <FocusSettings />

      <NamazSettingsCard />

      <RemindersSettingsCard />

      <Card>
        <div className="px-4 pt-4">
          <SectionLabel>Device storage</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">Browser se lock karwao</h2>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
            {info?.persisted
              ? 'Storage locked hai. Browser kam jagah par bhi ise delete nahi karega.'
              : 'Storage abhi locked nahi hai. Lock karne se data delete hone ka risk kam hota hai.'}
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted">
            <HardDrives size={13} /> {formatBytes(info?.usage ?? null)} used
            <span className="text-line">·</span>
            <UploadSimple size={12} /> {busy === 'persist' ? 'lock ho raha…' : info?.persisted ? 'persisted' : 'best effort'}
          </p>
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
          <SectionLabel>About</SectionLabel>
          <h2 className="mt-2 font-display text-[19px] leading-tight">Tarteeb</h2>
          <p className="mt-1 text-[12px] text-muted">tarteeb se sukoon</p>
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted">
            <Info size={13} /> Phase 4 · v4.0.0 · local-first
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

      <ConfirmDialog
        open={pendingFile != null}
        onClose={() => setPendingFile(null)}
        onConfirm={() => void handleImport()}
        title="Import karein?"
        body={
          <>
            <span className="text-ink">{pendingFile?.name}</span> import hoga aur abhi ka saara data replace ho
            jayega. Yeh undo nahi hota.
          </>
        }
        confirmLabel="Haan, import karo"
        tone="danger"
        busy={busy === 'import'}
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
