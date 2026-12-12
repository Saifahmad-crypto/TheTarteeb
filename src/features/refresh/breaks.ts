export type BreakActivityId =
  | 'water'
  | 'eyes2020'
  | 'neck'
  | 'wrist'
  | 'walk'
  | 'breathing'

export const BREAK_ACTIVITIES: BreakActivityId[] = [
  'water',
  'eyes2020',
  'neck',
  'wrist',
  'walk',
  'breathing'
]

/** Deterministic next index, never repeating the previous one. */
export function nextBreakIndex(previous: number | null, seed: number): number {
  const total = BREAK_ACTIVITIES.length
  if (previous == null) return ((seed % total) + total) % total
  // Rotate by a seed-derived offset, then skip the previous activity.
  const offset = (seed % (total - 1)) + 1
  return (previous + offset) % total
}

export function breakActivityAt(index: number): BreakActivityId {
  return BREAK_ACTIVITIES[((index % BREAK_ACTIVITIES.length) + BREAK_ACTIVITIES.length) % BREAK_ACTIVITIES.length]
}
