import type { AmbientId } from '../../types'

export const MAX_ACTIVE_SOUNDS = 3

/** Can this sound be added without exceeding the mix limit? */
export function canAddSound(active: AmbientId[], id: AmbientId): boolean {
  if (active.includes(id)) return true
  return active.length < MAX_ACTIVE_SOUNDS
}

/** Toggles a sound on/off, enforcing the 3-sound cap. */
export function toggleSound(active: AmbientId[], id: AmbientId): AmbientId[] {
  if (active.includes(id)) return active.filter((entry) => entry !== id)
  if (active.length >= MAX_ACTIVE_SOUNDS) return active
  return [...active, id]
}

export interface SleepTimerState {
  /** 0-1 volume multiplier. */
  factor: number
  remainingSeconds: number
  finished: boolean
}

/** Fade the last 10 seconds to zero, then stop. */
export function sleepTimerState(
  elapsedSeconds: number,
  totalMinutes: number,
  fadeSeconds = 10
): SleepTimerState {
  const total = totalMinutes * 60
  if (totalMinutes <= 0) return { factor: 1, remainingSeconds: 0, finished: false }
  const remaining = Math.max(0, total - elapsedSeconds)
  if (remaining <= 0) return { factor: 0, remainingSeconds: 0, finished: true }
  if (remaining >= fadeSeconds) return { factor: 1, remainingSeconds: remaining, finished: false }
  return { factor: remaining / fadeSeconds, remainingSeconds: remaining, finished: false }
}
