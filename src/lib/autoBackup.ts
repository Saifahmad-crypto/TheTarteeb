import { db } from '../db/db'
import { getMeta, setMeta } from '../db/actions'
import { buildBackupFile } from './backup'
import { todayKey } from './dates'
import { isDemoMode } from './demo'

/**
 * Daily automatic backup to a user-chosen folder (File System Access API,
 * Chromium only). The directory handle is stored in IndexedDB on this
 * device and never leaves it. Unsupported browsers simply hide the card.
 */

const DIR_KEY = 'autoBackupDir'
const LAST_KEY = 'lastAutoBackupAt'
const DUE_MS = 20 * 60 * 60 * 1000

type PermissionState = 'granted' | 'denied' | 'prompt'

interface DirHandleLike {
  kind: 'directory'
  name: string
  queryPermission: (desc?: { mode?: string }) => Promise<PermissionState>
  requestPermission: (desc?: { mode?: string }) => Promise<PermissionState>
  getFileHandle: (name: string, opts?: { create?: boolean }) => Promise<FileHandleLike>
}

interface FileHandleLike {
  createWritable: () => Promise<{
    write: (data: Blob) => Promise<void>
    close: () => Promise<void>
  }>
}

export function autoBackupSupported(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window
}

export type AutoBackupPermission = PermissionState | 'none'

/** Current folder permission for the UI status line (never prompts). */
export async function getAutoBackupPermission(): Promise<AutoBackupPermission> {
  const handle = await storedHandle()
  if (!handle) return 'none'
  try {
    return await handle.queryPermission({ mode: 'readwrite' })
  } catch {
    return 'none'
  }
}

async function storedHandle(): Promise<DirHandleLike | null> {
  const row = await db.meta.get(DIR_KEY)
  return (row?.value as unknown as DirHandleLike | undefined) ?? null
}

/** Pick (or re-grant) the backup folder. Must be called from a user gesture. */
export async function pickAutoBackupFolder(): Promise<string | null> {
  if (!autoBackupSupported()) return null
  const picker = (
    window as unknown as {
      showDirectoryPicker: (opts?: { mode?: string }) => Promise<DirHandleLike>
    }
  ).showDirectoryPicker
  const handle = await picker({ mode: 'readwrite' })
  const permission = await handle.requestPermission({ mode: 'readwrite' })
  if (permission !== 'granted') return null
  await db.meta.put({ key: DIR_KEY, value: handle as unknown as string })
  return handle.name
}

/** Write today's backup into the chosen folder when one is due. Returns true if written. */
export async function runAutoBackupIfDue(enabled: boolean): Promise<boolean> {
  return runAutoBackup(enabled, false)
}

/** Write a backup into the chosen folder right now, ignoring the due check. */
export async function runAutoBackupNow(enabled: boolean): Promise<boolean> {
  return runAutoBackup(enabled, true)
}

async function runAutoBackup(enabled: boolean, force: boolean): Promise<boolean> {
  if (!enabled || isDemoMode() || !autoBackupSupported()) return false
  const handle = await storedHandle()
  if (!handle) return false
  let permission: PermissionState
  try {
    permission = await handle.queryPermission({ mode: 'readwrite' })
  } catch {
    return false
  }
  if (permission !== 'granted') return false
  if (!force) {
    const last = await getMeta(LAST_KEY)
    if (last && Date.now() - new Date(last).getTime() < DUE_MS) return false
  }
  try {
    const { file } = await buildBackupFile(`tarteeb-backup-${todayKey()}.json`)
    const fileHandle = await handle.getFileHandle(file.name, { create: true })
    const writable = await fileHandle.createWritable()
    await writable.write(file)
    await writable.close()
    const now = new Date().toISOString()
    await setMeta(LAST_KEY, now)
    await setMeta('lastBackupAt', now)
    return true
  } catch {
    return false
  }
}
