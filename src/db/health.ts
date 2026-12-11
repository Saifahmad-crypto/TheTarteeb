import { db } from './db'
import i18n from '../i18n'

export interface DatabaseHealth {
  available: boolean
  message: string
}

/**
 * IndexedDB can be missing entirely (some private modes) or blocked by the
 * browser. Check once at startup so the UI can warn before the user types.
 */
export async function checkDatabase(): Promise<DatabaseHealth> {
  if (typeof indexedDB === 'undefined') {
    return {
      available: false,
      message: i18n.t('errors.dbUnavailable')
    }
  }
  try {
    await db.open()
    return { available: true, message: '' }
  } catch {
    return {
      available: false,
      message: i18n.t('errors.dbOpenFailed')
    }
  }
}
