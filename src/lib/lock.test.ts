import { afterEach, describe, expect, it } from 'vitest'
import {
  backoffDelayMs,
  buildLockConfig,
  clearLockConfig,
  generateRecoveryCode,
  hashPin,
  hashRecoveryCode,
  lockRemainingMs,
  normalizeRecoveryCode,
  readLockConfig,
  shouldLockOnVisible,
  verifyPin,
  verifyRecoveryCode,
  writeLockConfig,
  LOCK_STORAGE_KEY
} from './lock'

const store = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k)
  },
  configurable: true
})
Object.defineProperty(globalThis, 'window', {
  value: { localStorage: (globalThis as { localStorage: unknown }).localStorage, dispatchEvent: () => true },
  configurable: true
})

afterEach(() => {
  store.clear()
})

describe('PIN hashing', () => {
  it('hashes and verifies, and rejects wrong PINs', async () => {
    const hashed = await hashPin('4821')
    expect(hashed.hash).not.toContain('4821')
    expect(await verifyPin('4821', hashed)).toBe(true)
    expect(await verifyPin('4822', hashed)).toBe(false)
    expect(await verifyPin('', hashed)).toBe(false)
  })

  it('uses a fresh salt each time', async () => {
    const a = await hashPin('1234')
    const b = await hashPin('1234')
    expect(a.salt).not.toBe(b.salt)
    expect(a.hash).not.toBe(b.hash)
  })
})

describe('recovery code', () => {
  it('generates a grouped code and verifies it case/dash-insensitively', async () => {
    const code = generateRecoveryCode()
    expect(code).toMatch(/^([A-Z2-9]{4}-){3}[A-Z2-9]{4}$/)
    const hashed = await hashRecoveryCode(code)
    const recoveryConfig = {
      recoverySalt: hashed.salt,
      recoveryHash: hashed.hash,
      recoveryIterations: hashed.iterations
    }
    expect(await verifyRecoveryCode(code.toLowerCase(), recoveryConfig)).toBe(true)
    expect(await verifyRecoveryCode(code.replace(/-/g, ' '), recoveryConfig)).toBe(true)
    expect(await verifyRecoveryCode('AAAA-AAAA-AAAA-AAAA', recoveryConfig)).toBe(false)
  })

  it('normalizes separators and case', () => {
    expect(normalizeRecoveryCode(' ab12-cd34 ')).toBe('AB12CD34')
  })
})

describe('backoff and timing', () => {
  it('adds increasing delays after five wrong attempts', () => {
    expect(backoffDelayMs(4)).toBe(0)
    expect(backoffDelayMs(5)).toBe(30_000)
    expect(backoffDelayMs(6)).toBe(120_000)
    expect(backoffDelayMs(7)).toBe(300_000)
    expect(backoffDelayMs(8)).toBe(900_000)
    expect(backoffDelayMs(99)).toBe(900_000)
  })

  it('reports remaining lock time against a mocked clock', () => {
    expect(lockRemainingMs({ lockedUntil: 10_000 }, 4_000)).toBe(6_000)
    expect(lockRemainingMs({ lockedUntil: 10_000 }, 10_000)).toBe(0)
    expect(lockRemainingMs({ lockedUntil: 10_000 }, 11_000)).toBe(0)
  })

  it('locks on return according to the idle delay', () => {
    const t0 = 1_000_000
    expect(shouldLockOnVisible({ idleMinutes: 0 }, t0, t0 + 1)).toBe(true)
    expect(shouldLockOnVisible({ idleMinutes: 1 }, t0, t0 + 30_000)).toBe(false)
    expect(shouldLockOnVisible({ idleMinutes: 1 }, t0, t0 + 60_000)).toBe(true)
    expect(shouldLockOnVisible({ idleMinutes: 15 }, t0, t0 + 5 * 60_000)).toBe(false)
    expect(shouldLockOnVisible({ idleMinutes: 5 }, null, t0)).toBe(false)
  })
})

describe('storage', () => {
  it('round-trips config without ever storing the PIN', async () => {
    const pinHash = await hashPin('987654')
    const recoveryHash = await hashRecoveryCode('ABCD-EFGH-JKMN-PQRS')
    const config = buildLockConfig('987654', pinHash, recoveryHash, 5)
    writeLockConfig(config)
    const raw = store.get(LOCK_STORAGE_KEY) ?? ''
    expect(raw).not.toContain('987654')
    expect(raw).not.toContain('ABCD')
    const read = readLockConfig()
    expect(read?.pinLength).toBe(6)
    expect(read?.idleMinutes).toBe(5)
    expect(read?.hash).toBe(pinHash.hash)
    clearLockConfig()
    expect(readLockConfig()).toBeNull()
  })
})
