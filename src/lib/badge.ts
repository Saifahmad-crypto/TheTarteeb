import type { Item } from '../types'
import { isDemoMode } from './demo'

/**
 * Home-screen app-icon badge (Badging API). The count is overdue plus
 * due-today tasks and deadlines only — worship, money and every other
 * category are never included.
 */
export function badgeCount(items: readonly Item[], today: string): number {
  let count = 0
  for (const item of items) {
    if (item.done) continue
    if (item.kind !== 'task' && item.kind !== 'deadline') continue
    const overdue = item.dueDate !== null && item.dueDate <= today
    const dueToday = item.scheduledFor === today
    if (overdue || dueToday) count += 1
  }
  return count
}

type BadgeNavigator = {
  setAppBadge?: (contents?: number) => Promise<void>
  clearAppBadge?: () => Promise<void>
}

export function badgeSupported(): boolean {
  if (typeof navigator === 'undefined') return false
  const nav = navigator as BadgeNavigator
  return typeof nav.setAppBadge === 'function' && typeof nav.clearAppBadge === 'function'
}

/**
 * Applies the badge when the setting is on and supported. Clears at zero
 * or when disabled. Best-effort: browsers may reject (not installed,
 * insecure context) — failures are swallowed by design.
 */
export async function applyBadge(count: number, enabled: boolean): Promise<void> {
  // The badge is never set or cleared in demo mode.
  if (isDemoMode()) return
  if (!badgeSupported()) return
  const nav = navigator as BadgeNavigator
  try {
    if (enabled && count > 0) {
      await nav.setAppBadge?.(count)
    } else {
      await nav.clearAppBadge?.()
    }
  } catch {
    // Badge is a nicety, never an error surface.
  }
}

/** Milliseconds from `now` until the next local midnight. */
export function msUntilMidnight(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0)
  return Math.max(1, next.getTime() - now.getTime())
}
