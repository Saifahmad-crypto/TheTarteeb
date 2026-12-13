import i18n from '../i18n'

/**
 * Errors that reach the user should stay calm and in the current language.
 * IndexedDB, storage and other browser APIs throw technical names like
 * `QuotaExceededError`; those names never belong on screen, so they are mapped
 * to short bilingual sentences here.
 */
const BY_NAME: Record<string, string> = {
  QuotaExceededError: 'errors.storageFull',
  DatabaseClosedError: 'errors.dbBusy',
  AbortError: 'errors.dbBusy',
  InvalidStateError: 'errors.dbBusy',
  VersionError: 'errors.dbVersion',
  SecurityError: 'errors.dbUnavailable'
}

let calmSet: Set<string> | null = null

/** Every translated error sentence, so already-calm messages pass through. */
function calmMessages(): Set<string> {
  if (calmSet) return calmSet
  const messages = new Set<string>()
  for (const language of ['en', 'hinglish']) {
    const bundle = i18n.getResourceBundle(language, 'translation') as
      | { errors?: Record<string, unknown> }
      | undefined
    const errors = bundle?.errors
    if (!errors) continue
    for (const value of Object.values(errors)) {
      if (typeof value === 'string') messages.add(value)
    }
  }
  calmSet = messages
  return messages
}

function errorName(error: unknown): string {
  if (error && typeof error === 'object' && 'name' in error) {
    const name = (error as { name?: unknown }).name
    if (typeof name === 'string') return name
  }
  return ''
}

export function isCalmMessage(message: string): boolean {
  return calmMessages().has(message)
}

/**
 * A calm, translated sentence for any thrown value.
 *
 * - Known browser errors become storage/database sentences.
 * - Messages that already came from the translation files are kept as they are
 *   (the backup code throws these on purpose).
 * - Everything technical falls back to a generic sentence, or `fallbackKey`
 *   when the caller has a more specific calm sentence.
 */
export function userMessage(error: unknown, fallbackKey = 'errors.generic'): string {
  const mapped = BY_NAME[errorName(error)]
  if (mapped) return i18n.t(mapped)
  if (error instanceof Error && error.message && isCalmMessage(error.message)) {
    return error.message
  }
  if (typeof error === 'string' && isCalmMessage(error)) return error
  return i18n.t(fallbackKey)
}
