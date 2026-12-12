/** Hijri date via Intl islamic-umalqura with a safe fallback. */

const formatterCache = new Map<string, Intl.DateTimeFormat>()

/**
 * Returns a short Hijri date (e.g. "1 Rajab 1448") or null when the browser
 * cannot format it. Never throws.
 */
export function hijriDate(dateKey: string, locale = 'en'): string | null {
  const key = `${locale}`
  try {
    let formatter = formatterCache.get(key)
    if (!formatter) {
      formatter = new Intl.DateTimeFormat(locale, {
        calendar: 'islamic-umalqura',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      } as Intl.DateTimeFormatOptions)
      formatterCache.set(key, formatter)
    }
    const date = new Date(`${dateKey}T12:00:00`)
    if (Number.isNaN(date.getTime())) return null
    const parts = formatter.formatToParts(date)
    if (!parts.some((part) => part.type === 'year')) return null
    return formatter.format(date)
  } catch {
    return null
  }
}

/** Just the Hijri day number, for the tiny number under a calendar cell. */
export function hijriDay(dateKey: string, locale = 'en'): string | null {
  try {
    const formatter = new Intl.DateTimeFormat(locale, {
      calendar: 'islamic-umalqura',
      day: 'numeric'
    } as Intl.DateTimeFormatOptions)
    const date = new Date(`${dateKey}T12:00:00`)
    if (Number.isNaN(date.getTime())) return null
    return formatter.format(date)
  } catch {
    return null
  }
}
