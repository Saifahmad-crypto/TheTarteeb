import i18n from '../i18n'
import type { AppLanguage } from '../types'

/**
 * Indian English keeps day/month names familiar for both locales while still
 * producing stable, testable output (no browser-locale surprises).
 */
export const INTL_LOCALE = 'en-IN'

export function currentLanguage(): AppLanguage {
  return i18n.language === 'hinglish' ? 'hinglish' : 'en'
}

export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(INTL_LOCALE, options).format(value)
}

export function formatDate(
  date: Date,
  options: Intl.DateTimeFormatOptions,
  timeZone?: string
): string {
  return new Intl.DateTimeFormat(INTL_LOCALE, timeZone ? { ...options, timeZone } : options).format(date)
}

export interface TimeFormatOptions {
  /** true = 12h, false = 24h */
  hour12?: boolean
  timeZone?: string
}

export function formatTime(date: Date, options: TimeFormatOptions = {}): string {
  const hour12 = options.hour12 ?? true
  const base: Intl.DateTimeFormatOptions = {
    hour: hour12 ? 'numeric' : '2-digit',
    minute: '2-digit',
    hour12
  }
  try {
    return formatDate(date, base, options.timeZone)
  } catch {
    return formatDate(date, base)
  }
}

/** "1 day left" / "3 days left" using Intl plural categories, not string hacks. */
export function plural(
  key: string,
  count: number,
  options: Record<string, unknown> = {}
): string {
  const category = new Intl.PluralRules(INTL_LOCALE).select(count)
  const suffix = category === 'one' ? 'one' : 'other'
  return i18n.t(`${key}_${suffix}`, { count, ...options })
}
