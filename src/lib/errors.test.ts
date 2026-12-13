import { beforeEach, describe, expect, it } from 'vitest'
import i18n from '../i18n'
import { isCalmMessage, userMessage } from './errors'

function namedError(name: string, message = 'technical detail'): Error {
  const error = new Error(message)
  error.name = name
  return error
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

describe('calm user error messages', () => {
  it('keeps messages that already came from the translation files', () => {
    const calm = i18n.t('errors.backupJson')
    expect(isCalmMessage(calm)).toBe(true)
    expect(userMessage(new Error(calm))).toBe(calm)
    expect(userMessage(calm)).toBe(calm)
  })

  it('maps browser storage errors to calm sentences', () => {
    expect(userMessage(namedError('QuotaExceededError'))).toBe(i18n.t('errors.storageFull'))
    expect(userMessage(namedError('DatabaseClosedError'))).toBe(i18n.t('errors.dbBusy'))
    expect(userMessage(namedError('AbortError'))).toBe(i18n.t('errors.dbBusy'))
    expect(userMessage(namedError('VersionError'))).toBe(i18n.t('errors.dbVersion'))
    expect(userMessage(namedError('SecurityError'))).toBe(i18n.t('errors.dbUnavailable'))
  })

  it('never shows a raw technical message', () => {
    expect(userMessage(new Error('Failed to fetch'))).toBe(i18n.t('errors.generic'))
    expect(userMessage('Uncaught TypeError: x is undefined')).toBe(i18n.t('errors.generic'))
  })

  it('uses a caller-specific calm fallback when given one', () => {
    expect(userMessage(new Error('boom'), 'settings.messages.importFail')).toBe(
      i18n.t('settings.messages.importFail')
    )
  })

  it('handles missing values without throwing', () => {
    expect(userMessage(null)).toBe(i18n.t('errors.generic'))
    expect(userMessage(undefined)).toBe(i18n.t('errors.generic'))
    expect(userMessage({})).toBe(i18n.t('errors.generic'))
  })

  it('speaks the same calm sentence in Hinglish', async () => {
    await i18n.changeLanguage('hinglish')
    expect(userMessage(namedError('QuotaExceededError'))).toBe(i18n.t('errors.storageFull'))
    expect(userMessage(new Error('Failed to fetch'))).toBe(i18n.t('errors.generic'))
  })
})
