import { beforeAll, describe, expect, it } from 'vitest'
import type { Account } from '../../types'
import i18n from '../../i18n'
import { detectSecret, maskIdentifier, resetLabel, sortAccounts } from './accounts'

beforeAll(async () => {
  await i18n.changeLanguage('hinglish')
})

function account(overrides: Partial<Account> = {}): Account {
  return {
    id: 1,
    tool: 'ChatGPT',
    label: 'Personal',
    identifier: 'jawwad@gmail.com',
    plan: 'Free',
    status: 'available',
    resetAt: null,
    lastUsedAt: null,
    notes: '',
    hideEmail: true,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides
  }
}

describe('secret detection', () => {
  it('blocks API-key-looking values', () => {
    expect(detectSecret(['sk-proj-abcdefghijklmnop'])).not.toBeNull()
    expect(detectSecret(['ghp_abcdefghijklmnop'])).not.toBeNull()
    expect(detectSecret(['AIzaSyA1234567890abcdefghijklmnop'])).not.toBeNull()
    expect(detectSecret(['-----BEGIN RSA PRIVATE KEY-----'])).not.toBeNull()
  })

  it('blocks long random strings with letters and digits', () => {
    expect(detectSecret(['aB3dE5fG7hI9jK1lM3nO5pQ7rS9tU1vW'])).not.toBeNull()
  })

  it('allows normal notes and emails', () => {
    expect(detectSecret(['jawwad@gmail.com', 'Free plan', 'Maths ke liye'])).toBeNull()
    expect(detectSecret(['short-token-123'])).toBeNull()
    expect(detectSecret([null, undefined, ''])).toBeNull()
  })
})

describe('email masking', () => {
  it('masks the local part but keeps the domain', () => {
    expect(maskIdentifier('jawwad@gmail.com')).toBe('j***@gmail.com')
    expect(maskIdentifier('a@x.com')).toBe('a***@x.com')
  })

  it('masks usernames without an @', () => {
    expect(maskIdentifier('jawwad')).toBe('ja***d')
    expect(maskIdentifier('ab')).toBe('***')
    expect(maskIdentifier('')).toBe('')
  })
})

describe('reset labels', () => {
  const now = new Date('2026-12-10T10:00:00Z')

  it('shows minutes and hours', () => {
    expect(resetLabel('2026-12-10T10:25:00Z', now)).toBe('resets in 25m')
    expect(resetLabel('2026-12-10T13:20:00Z', now)).toBe('resets in 3h 20m')
    expect(resetLabel('2026-12-12T12:00:00Z', now)).toBe('resets in 2d 2h')
  })

  it('handles elapsed and missing resets', () => {
    expect(resetLabel('2026-12-10T09:00:00Z', now)).toBe('reset ho gaya')
    expect(resetLabel(null, now)).toBeNull()
    expect(resetLabel('not-a-date', now)).toBeNull()
  })

  it('uses English reset copy when the language changes', async () => {
    await i18n.changeLanguage('en')
    expect(resetLabel('2026-12-10T10:25:00Z', now)).toBe('resets in 25m')
    expect(resetLabel('2026-12-10T09:00:00Z', now)).toBe('reset done')
    await i18n.changeLanguage('hinglish')
  })
})

describe('account sorting', () => {
  it('puts available first, then resetting, then limit', () => {
    const sorted = sortAccounts([
      account({ id: 1, tool: 'Claude', status: 'limit' }),
      account({ id: 2, tool: 'Cursor', status: 'available' }),
      account({ id: 3, tool: 'Gemini', status: 'resetting' })
    ])
    expect(sorted.map((entry) => entry.tool)).toEqual(['Cursor', 'Gemini', 'Claude'])
  })

  it('sorts resetting accounts by soonest reset', () => {
    const sorted = sortAccounts([
      account({ id: 1, tool: 'B', status: 'resetting', resetAt: '2026-12-11T10:00:00Z' }),
      account({ id: 2, tool: 'A', status: 'resetting', resetAt: '2026-12-10T12:00:00Z' })
    ])
    expect(sorted.map((entry) => entry.tool)).toEqual(['A', 'B'])
  })

  it('sorts available accounts alphabetically by tool', () => {
    const sorted = sortAccounts([
      account({ id: 1, tool: 'Zed' }),
      account({ id: 2, tool: 'Alpha' })
    ])
    expect(sorted.map((entry) => entry.tool)).toEqual(['Alpha', 'Zed'])
  })
})
