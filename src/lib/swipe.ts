/** Pure swipe maths — tested without any DOM. */

export interface SwipeGesture {
  dx: number
  dy: number
  durationMs: number
  width: number
}

export type SwipeAction = 'complete' | 'secondary' | null

/** Trigger at ~35% of the row width, or on a fast flick (>0.5 px/ms horizontally). */
export function swipeAction({ dx, dy, durationMs, width }: SwipeGesture): SwipeAction {
  const absX = Math.abs(dx)
  const absY = Math.abs(dy)
  // Axis lock: mostly vertical movement is scrolling, never a swipe.
  if (absY > absX) return null
  const threshold = width * 0.35
  const velocity = durationMs > 0 ? absX / durationMs : 0
  const flick = absX > 24 && velocity > 0.5
  if (absX >= threshold || flick) return dx > 0 ? 'complete' : 'secondary'
  return null
}

/** Fraction of the row dragged, clamped to [-1, 1]. */
export function swipeProgress(dx: number, width: number): number {
  if (width <= 0) return 0
  return Math.max(-1, Math.min(1, dx / width))
}

/** True when the gesture is mostly vertical (should scroll, not swipe). */
export function isVerticalScroll(dx: number, dy: number): boolean {
  return Math.abs(dy) > Math.abs(dx)
}
