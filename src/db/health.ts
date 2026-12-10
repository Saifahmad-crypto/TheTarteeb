import { db } from './db'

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
      message: 'Is browser me IndexedDB band hai. Data save nahi hoga — private mode chhod kar dobara kholo.'
    }
  }
  try {
    await db.open()
    return { available: true, message: '' }
  } catch {
    return {
      available: false,
      message: 'Database khul nahi raha. Data save nahi hoga. Browser storage allow karo ya normal mode me kholo.'
    }
  }
}
