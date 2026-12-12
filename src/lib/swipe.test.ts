import { describe, expect, it } from 'vitest'
import { isVerticalScroll, swipeAction, swipeProgress } from './swipe'

describe('swipeAction', () => {
  it('triggers complete at 35% width to the right', () => {
    expect(swipeAction({ dx: 36, dy: 0, durationMs: 300, width: 100 })).toBe('complete')
    expect(swipeAction({ dx: 34, dy: 0, durationMs: 300, width: 100 })).toBeNull()
  })

  it('triggers the secondary action to the left', () => {
    expect(swipeAction({ dx: -36, dy: 0, durationMs: 300, width: 100 })).toBe('secondary')
  })

  it('triggers on a fast flick past 24px', () => {
    // 30px in 40ms = 0.75 px/ms, below the 35% threshold but a flick.
    expect(swipeAction({ dx: 30, dy: 0, durationMs: 40, width: 200 })).toBe('complete')
  })

  it('does not trigger on a slow short drag', () => {
    expect(swipeAction({ dx: 30, dy: 0, durationMs: 600, width: 200 })).toBeNull()
  })

  it('never fires on a mostly vertical move', () => {
    expect(swipeAction({ dx: 40, dy: 80, durationMs: 100, width: 100 })).toBeNull()
    expect(isVerticalScroll(5, 50)).toBe(true)
    expect(isVerticalScroll(50, 5)).toBe(false)
  })
})

describe('swipeProgress', () => {
  it('tracks the drag fraction, clamped to [-1, 1]', () => {
    expect(swipeProgress(50, 100)).toBe(0.5)
    expect(swipeProgress(-150, 100)).toBe(-1)
    expect(swipeProgress(150, 100)).toBe(1)
    expect(swipeProgress(10, 0)).toBe(0)
  })
})
