import type { AccentColorId, FontSizeId, ThemePreference } from '../types'
import { storageKey } from './demo'

/** Mirror of the saved theme so <head> can paint the right colours before React. */
export const THEME_STORAGE_KEY = 'tarteeb.theme'

export type ResolvedTheme = 'light' | 'dark'

export function parseStoredTheme(value: string | null | undefined): ThemePreference | null {
  return value === 'light' || value === 'dark' || value === 'system' ? value : null
}

/** Resolve a preference to the concrete theme that should be painted. */
export function resolveTheme(preference: ThemePreference, prefersDark: boolean): ResolvedTheme {
  if (preference === 'dark') return 'dark'
  if (preference === 'light') return 'light'
  return prefersDark ? 'dark' : 'light'
}

/** Evening auto-dark (idea 8): from 18:00, system-theme users get dark. */
export const EVENING_DARK_FROM_HOUR = 18

/**
 * Like resolveTheme, but `system` turns dark in the evening so the app
 * settles with the day. Explicit light/dark choices are always respected.
 * The hour is a parameter (never read from the clock here) so it stays pure.
 */
export function resolveThemeAt(
  preference: ThemePreference,
  prefersDark: boolean,
  hour: number
): ResolvedTheme {
  if (preference === 'system' && hour >= EVENING_DARK_FROM_HOUR) return 'dark'
  return resolveTheme(preference, prefersDark)
}

export function themeColor(resolved: ResolvedTheme): '#FFFFFF' | '#000000' {
  return resolved === 'dark' ? '#000000' : '#FFFFFF'
}

export function readStoredTheme(
  storage: Pick<Storage, 'getItem'> = localStorage
): ThemePreference | null {
  try {
    return parseStoredTheme(storage.getItem(storageKey(THEME_STORAGE_KEY)))
  } catch {
    return null
  }
}

export function writeStoredTheme(
  preference: ThemePreference,
  storage: Pick<Storage, 'setItem'> = localStorage
): void {
  try {
    storage.setItem(storageKey(THEME_STORAGE_KEY), preference)
  } catch {
    // Private mode / quota — the inline boot script falls back to system.
  }
}

export function systemPrefersDark(): boolean {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
  } catch {
    return false
  }
}

/** Apply a theme instantly: attribute, native controls and browser chrome. */
export function applyTheme(
  preference: ThemePreference,
  prefersDark: boolean,
  root: HTMLElement = document.documentElement,
  hour: number = new Date().getHours()
): ResolvedTheme {
  const resolved = resolveThemeAt(preference, prefersDark, hour)
  root.setAttribute('data-theme', resolved)
  root.style.colorScheme = resolved
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', themeColor(resolved))
  return resolved
}

/** Apply accent preset and base font size (extras 3–4) via html attributes. */
export function applyAppearance(
  accent: AccentColorId,
  fontSize: FontSizeId,
  root: HTMLElement = document.documentElement
): void {
  root.setAttribute('data-accent', accent)
  root.setAttribute('data-fontsize', fontSize)
}

/** Mirrors so the pre-paint boot script can apply accent/font size instantly. */
export const ACCENT_STORAGE_KEY = 'tarteeb.accent'
export const FONTSIZE_STORAGE_KEY = 'tarteeb.fontsize'

export function writeStoredAppearance(
  accent: AccentColorId,
  fontSize: FontSizeId,
  storage: Pick<Storage, 'setItem'> = localStorage
): void {
  try {
    storage.setItem(storageKey(ACCENT_STORAGE_KEY), accent)
    storage.setItem(storageKey(FONTSIZE_STORAGE_KEY), fontSize)
  } catch {
    // Private mode / quota — boot falls back to defaults.
  }
}

export const AMOLED_STORAGE_KEY = 'tarteeb.amoled'

/** Mirror the AMOLED choice so the pre-paint boot script can apply it. */
export function writeStoredAmoled(
  on: boolean,
  storage: Pick<Storage, 'setItem'> = localStorage
): void {
  try {
    storage.setItem(storageKey(AMOLED_STORAGE_KEY), on ? '1' : '0')
  } catch {
    // Private mode / quota — boot falls back to the normal dark palette.
  }
}

export const MOTION_STORAGE_KEY = 'tarteeb.motion'

export function applyMotion(reduced: boolean, root: HTMLElement = document.documentElement): void {
  root.setAttribute('data-motion', reduced ? 'reduced' : 'auto')
}

export function writeStoredMotion(
  reduced: boolean,
  storage: Pick<Storage, 'setItem'> = localStorage
): void {
  try {
    storage.setItem(storageKey(MOTION_STORAGE_KEY), reduced ? 'reduced' : 'auto')
  } catch {
    // Private mode / quota — boot falls back to system preference.
  }
}
