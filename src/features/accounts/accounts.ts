import type { Account, AccountStatus } from '../../types'
import i18n from '../../i18n'

const SECRET_PATTERNS: RegExp[] = [
  /\bsk-[A-Za-z0-9_-]{12,}/,
  /\bsk_[A-Za-z0-9]{12,}/,
  /\bgh[pousr]_[A-Za-z0-9]{12,}/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/,
  /\bAIza[0-9A-Za-z_-]{20,}/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}/,
  /\bAKIA[0-9A-Z]{12,}/,
  /\bASIA[0-9A-Z]{12,}/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/
]

/**
 * Blocks accidental password/API-key storage. This is a basic guard, not a
 * guarantee — the screen also tells the user to never paste secrets.
 */
export function detectSecret(values: Array<string | null | undefined>): string | null {
  for (const value of values) {
    if (!value) continue
    const text = value.trim()
    if (!text) continue
    if (SECRET_PATTERNS.some((pattern) => pattern.test(text))) {
      return i18n.t('accounts.secret.looksLikeKey')
    }
    for (const token of text.split(/\s+/)) {
      if (token.length < 32) continue
      if (!/^[A-Za-z0-9_\-+/=]+$/.test(token)) continue
      if (!/[A-Za-z]/.test(token) || !/\d/.test(token)) continue
      return i18n.t('accounts.secret.randomString')
    }
  }
  return null
}

export function maskIdentifier(value: string): string {
  const text = value.trim()
  if (!text) return ''
  const at = text.indexOf('@')
  if (at > 0) {
    const local = text.slice(0, at)
    const domain = text.slice(at)
    return `${local.slice(0, 1)}***${domain}`
  }
  if (text.length <= 3) return '***'
  return `${text.slice(0, 2)}***${text.slice(-1)}`
}

const STATUS_ORDER: Record<AccountStatus, number> = {
  available: 0,
  resetting: 1,
  limit: 2
}

export function sortAccounts(accounts: Account[]): Account[] {
  return [...accounts].sort((a, b) => {
    if (STATUS_ORDER[a.status] !== STATUS_ORDER[b.status]) {
      return STATUS_ORDER[a.status] - STATUS_ORDER[b.status]
    }
    const aReset = a.resetAt ? new Date(a.resetAt).getTime() : Number.POSITIVE_INFINITY
    const bReset = b.resetAt ? new Date(b.resetAt).getTime() : Number.POSITIVE_INFINITY
    if (aReset !== bReset) return aReset - bReset
    if (a.status === 'available' && b.status === 'available') {
      return a.tool.localeCompare(b.tool) || a.label.localeCompare(b.label)
    }
    return a.label.localeCompare(b.label)
  })
}

/** "resets in 3h 20m" / "reset ho gaya" */
export function resetLabel(resetAt: string | null, now: Date = new Date()): string | null {
  if (!resetAt) return null
  const target = new Date(resetAt)
  if (Number.isNaN(target.getTime())) return null
  const diff = target.getTime() - now.getTime()
  if (diff <= 0) return i18n.t('accounts.resetElapsed')
  const totalMinutes = Math.ceil(diff / 60_000)
  if (totalMinutes < 60) return i18n.t('accounts.resetMinutes', { count: totalMinutes })
  const totalHours = Math.floor(totalMinutes / 60)
  if (totalHours < 24) {
    const minutes = totalMinutes % 60
    return minutes > 0
      ? i18n.t('accounts.resetHoursMinutes', { count: totalHours, minutes })
      : i18n.t('accounts.resetHours', { count: totalHours })
  }
  const days = Math.floor(totalHours / 24)
  const hours = totalHours % 24
  return hours > 0
    ? i18n.t('accounts.resetDaysHours', { count: days, hours })
    : i18n.t('accounts.resetDays', { count: days })
}
