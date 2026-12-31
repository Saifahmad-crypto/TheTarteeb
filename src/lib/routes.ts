import type { Page } from '../types'

/** Every routable page in the app. Keep in sync with App's page switch. */
export const PAGES: Page[] = [
  'home',
  'focus',
  'week',
  'later',
  'projects',
  'learning',
  'done',
  'settings',
  'profile',
  'chat',
  'shared',
  'backup',
  'namaz',
  'accounts',
  'about',
  'academics',
  'eveningReview',
  'consistency',
  'refresh',
  'whatsnew',
  'timeline',
  'insights',
  'money',
  'habit',
  'ramadan',
  'ramadanHistory',
  'notes',
  'weeklyReview',
  'guitar',
  'apps',
  'deadlines',
  'vault'
]

/** Friendly aliases that resolve to a real page (desk routes use these). */
export const PAGE_ALIASES: Record<string, Page> = {
  learn: 'learning'
}

export function resolvePageAlias(value: string): Page | null {
  if (isPage(value)) return value
  return PAGE_ALIASES[value] ?? null
}

export function isPage(value: string): value is Page {
  return (PAGES as string[]).includes(value)
}
