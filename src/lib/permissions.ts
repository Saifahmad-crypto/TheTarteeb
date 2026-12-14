import { isDemoMode } from './demo'

export type NotificationPermissionState = 'unsupported' | 'default' | 'granted' | 'denied'

/**
 * Notifications are optional. Blocked or missing permission must never look
 * like an app failure, so every caller asks here instead of reading the global.
 */
export function notificationPermission(): NotificationPermissionState {
  try {
    if (typeof Notification === 'undefined') return 'unsupported'
    const state = Notification.permission
    if (state === 'granted' || state === 'denied') return state
    return 'default'
  } catch {
    return 'unsupported'
  }
}

/** Asks only when the browser still allows asking, and never throws. */
export async function askNotificationPermission(): Promise<NotificationPermissionState> {
  // No permission prompts in demo mode.
  if (isDemoMode()) return 'unsupported'
  if (notificationPermission() !== 'default') return notificationPermission()
  try {
    await Notification.requestPermission()
  } catch {
    // the browser can reject without a user gesture; treat it as still closed
  }
  return notificationPermission()
}
