import { askNotificationPermission, notificationPermission } from './permissions'
import { storageKey } from './demo'

let audioContext: AudioContext | null = null

/** Soft two-note chime — low volume, no external asset. */
export function playChime(): void {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    if (!audioContext) audioContext = new Ctor()
    const context = audioContext
    if (context.state === 'suspended') void context.resume()
    const start = context.currentTime
    const notes = [660, 880]
    notes.forEach((frequency, index) => {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0.0001, start + index * 0.18)
      gain.gain.exponentialRampToValueAtTime(0.12, start + index * 0.18 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + index * 0.18 + 0.35)
      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.start(start + index * 0.18)
      oscillator.stop(start + index * 0.18 + 0.4)
    })
  } catch {
    // Sound is a bonus, never a blocker.
  }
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
