/**
 * Device-local app lock. The PIN itself is never stored — only a salted
 * PBKDF2-HMAC-SHA256 hash. Everything lives in localStorage under one key,
 * outside Dexie, so backups never include it and imports never touch it.
 */

import { isDemoMode } from './demo'

export const LOCK_STORAGE_KEY = 'tarteeb.lock.v1'
export const PIN_ITERATIONS = 310_000
const KEY_BITS = 256
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export type IdleMinutes = 0 | 1 | 5 | 15

export interface LockConfig {
  salt: string
  hash: string
  iterations: number
  pinLength: number
  recoverySalt: string
  recoveryHash: string
  recoveryIterations: number
  failedAttempts: number
  lockedUntil: number
  idleMinutes: IdleMinutes
  hiddenAt: number | null
}

function toB64(bytes: Uint8Array): string {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin)
}

function fromB64(b64: string): Uint8Array {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function randomBytes(n: number): Uint8Array {
  const buf = new Uint8Array(n)
  crypto.getRandomValues(buf)
  return buf
}

async function derive(secret: string, saltB64: string, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    'PBKDF2',
    false,
    ['deriveBits']
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: fromB64(saltB64) as BufferSource, iterations, hash: 'SHA-256' },
    key,
    KEY_BITS
  )
  return toB64(new Uint8Array(bits))
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export async function hashPin(pin: string): Promise<{ salt: string; hash: string; iterations: number }> {
  const salt = toB64(randomBytes(16))
  const hash = await derive(pin, salt, PIN_ITERATIONS)
  return { salt, hash, iterations: PIN_ITERATIONS }
}

export async function verifyPin(pin: string, config: Pick<LockConfig, 'salt' | 'hash' | 'iterations'>): Promise<boolean> {
  const candidate = await derive(pin, config.salt, config.iterations)
  return timingSafeEqual(candidate, config.hash)
}

export function generateRecoveryCode(): string {
  const bytes = randomBytes(16)
  let raw = ''
  for (const b of bytes) raw += RECOVERY_ALPHABET[b % RECOVERY_ALPHABET.length]
  return raw.replace(/(.{4})(?=.)/g, '$1-')
}

export function normalizeRecoveryCode(input: string): string {
  return input.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
}

export async function hashRecoveryCode(code: string): Promise<{ salt: string; hash: string; iterations: number }> {
  const salt = toB64(randomBytes(16))
  const hash = await derive(normalizeRecoveryCode(code), salt, PIN_ITERATIONS)
  return { salt, hash, iterations: PIN_ITERATIONS }
}

export async function verifyRecoveryCode(
  code: string,
  config: Pick<LockConfig, 'recoverySalt' | 'recoveryHash' | 'recoveryIterations'>
): Promise<boolean> {
  const candidate = await derive(normalizeRecoveryCode(code), config.recoverySalt, config.recoveryIterations)
  return timingSafeEqual(candidate, config.recoveryHash)
}

/** Backoff after repeated wrong PINs: 30s, then 2m, 5m, 15m (capped). */
export function backoffDelayMs(failedAttempts: number): number {
  if (failedAttempts < 5) return 0
  const steps = [30_000, 120_000, 300_000, 900_000]
  return steps[Math.min(failedAttempts - 5, steps.length - 1)]
}

export function lockRemainingMs(config: Pick<LockConfig, 'lockedUntil'>, now: number): number {
  return Math.max(0, config.lockedUntil - now)
}

/** Whether returning to the app should lock it, given when it was hidden. */
export function shouldLockOnVisible(
  config: Pick<LockConfig, 'idleMinutes'>,
  hiddenAt: number | null,
  now: number
): boolean {
  if (hiddenAt == null) return false
  if (config.idleMinutes === 0) return true
  return now - hiddenAt >= config.idleMinutes * 60_000
}

export function readLockConfig(): LockConfig | null {
  // Demo mode never reads or writes the real lock (app lock is not shown in demo).
  if (isDemoMode()) return null
  try {
    const raw = window.localStorage.getItem(LOCK_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as LockConfig
    if (typeof parsed?.hash !== 'string' || typeof parsed?.salt !== 'string') return null
    return parsed
  } catch {
    return null
  }
}

export function writeLockConfig(config: LockConfig): void {
  if (isDemoMode()) return
  try {
    window.localStorage.setItem(LOCK_STORAGE_KEY, JSON.stringify(config))
  } catch {
    // Storage full/blocked: the lock simply will not persist this change.
  }
  window.dispatchEvent(new Event('tarteeb-lock-changed'))
}

export function clearLockConfig(): void {
  if (isDemoMode()) return
  try {
    window.localStorage.removeItem(LOCK_STORAGE_KEY)
  } catch {
    // already gone
  }
  window.dispatchEvent(new Event('tarteeb-lock-changed'))
}

export function buildLockConfig(
  pin: string,
  pinHash: Awaited<ReturnType<typeof hashPin>>,
  recoveryHash: Awaited<ReturnType<typeof hashRecoveryCode>>,
  idleMinutes: IdleMinutes = 0
): LockConfig {
  return {
    salt: pinHash.salt,
    hash: pinHash.hash,
    iterations: pinHash.iterations,
    pinLength: pin.length,
    recoverySalt: recoveryHash.salt,
    recoveryHash: recoveryHash.hash,
    recoveryIterations: recoveryHash.iterations,
    failedAttempts: 0,
    lockedUntil: 0,
    idleMinutes,
    hiddenAt: null
  }
}
