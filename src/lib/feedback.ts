import { askNotificationPermission, notificationPermission } from './permissions'
import { storageKey } from './demo'

let audioContext: AudioContext | null = null

function ensureAudioContext(): AudioContext | null {
  try {
    if (typeof window === 'undefined') return null
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    if (!audioContext) audioContext = new Ctor()
    return audioContext
  } catch {
    return null
  }
}

/**
 * Create/resume the shared AudioContext from a user gesture (first tap or
 * key press). Without this, completion sounds scheduled later — long after
 * the last gesture — stay silent because Chrome keeps the context suspended.
 */
export function warmUpAudio(): void {
  const context = ensureAudioContext()
  if (context && context.state === 'suspended') {
    void context.resume().catch(() => undefined)
  }
}

function scheduleTone(
  context: AudioContext,
  frequency: number,
  startAt: number,
  duration: number,
  peak: number
): void {
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.type = 'sine'
  oscillator.frequency.value = frequency
  gain.gain.setValueAtTime(0.0001, startAt)
  gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration)
  oscillator.connect(gain)
  gain.connect(context.destination)
  oscillator.start(startAt)
  oscillator.stop(startAt + duration + 0.05)
}

/** Soft two-note chime — low volume, no external asset. */
export async function playChime(): Promise<void> {
  const context = ensureAudioContext()
  if (!context) return
  try {
    if (context.state === 'suspended') await context.resume().catch(() => undefined)
    if (context.state !== 'running') return
    const start = context.currentTime
    scheduleTone(context, 660, start, 0.35, 0.18)
    scheduleTone(context, 880, start + 0.18, 0.35, 0.18)
  } catch {
    // Sound is a bonus, never a blocker.
  }
}

/** Very short tick for completions (task done, habit tick). */
export async function playTick(): Promise<void> {
  const context = ensureAudioContext()
  if (!context) return
  try {
    if (context.state === 'suspended') await context.resume().catch(() => undefined)
    if (context.state !== 'running') return
    scheduleTone(context, 880, context.currentTime, 0.14, 0.12)
  } catch {
    // Sound is a bonus, never a blocker.
  }
}

/** Respect the user's sound/vibration settings for a completion moment. */
export function completionFeedback(prefs: { sound: boolean; vibration: boolean }): void {
  if (prefs.sound) void playTick()
  if (prefs.vibration) vibrate(30)
}

export function vibrate(pattern: number | number[] = [120, 80, 120]): void {
  try {
    if (typeof navigator.vibrate === 'function') navigator.vibrate(pattern)
  } catch {
    // optional API
  }
}

export function notify(title: string, body: string): void {
  try {
    if (notificationPermission() !== 'granted') return
    new Notification(title, { body, icon: '/icons/icon-192.png', tag: 'tarteeb-timer' })
  } catch {
    // optional API
  }
}

export function maybeAskNotificationPermission(): void {
  try {
    if (notificationPermission() !== 'default') return
    if (localStorage.getItem(storageKey('tarteeb.notifAsked'))) return
    localStorage.setItem(storageKey('tarteeb.notifAsked'), '1')
    void askNotificationPermission().catch(() => undefined)
  } catch {
    // optional API
  }
}
