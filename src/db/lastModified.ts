import { db } from './db'

/**
 * Tracks the last time real user data changed, for the import comparison.
 * Bookkeeping keys are ignored so backups and the tracker itself do not
 * make the device look newer than it is.
 */
const IGNORED_META_KEYS = new Set([
  'lastModifiedAt',
  'lastBackupAt',
  'lastImportAt',
  'importUndo',
  'importUndoAt',
  'firstUseAt',
  'backupBannerDismissedAt'
])

let timer: ReturnType<typeof setTimeout> | null = null
let paused = false
let started = false

function scheduleWrite() {
  if (paused) return
  if (timer != null) clearTimeout(timer)
  timer = setTimeout(() => {
    timer = null
    if (paused) return
    void db.meta.put({ key: 'lastModifiedAt', value: new Date().toISOString() })
  }, 1000)
}

function isIgnoredMetaKey(key: unknown): boolean {
  return typeof key === 'string' && IGNORED_META_KEYS.has(key)
}

export function startLastModifiedTracker(): void {
  if (started) return
  started = true

  for (const table of db.tables) {
    const isMeta = table.name === 'meta'
    table.hook('creating', (primKey, obj) => {
      if (isMeta && isIgnoredMetaKey((obj as { key?: string } | undefined)?.key ?? primKey)) return
      scheduleWrite()
    })
    table.hook('updating', (_mods, primKey, obj) => {
      if (isMeta && isIgnoredMetaKey((obj as { key?: string } | undefined)?.key ?? primKey)) return
      scheduleWrite()
    })
    table.hook('deleting', (primKey, obj) => {
      if (isMeta && isIgnoredMetaKey((obj as { key?: string } | undefined)?.key ?? primKey)) return
      scheduleWrite()
    })
  }
}

/** Stops pending and future writes while a backup is being written. */
export function pauseLastModifiedTracking(): void {
  paused = true
  if (timer != null) {
    clearTimeout(timer)
    timer = null
  }
}

export function resumeLastModifiedTracking(): void {
  paused = false
}
