import { describe, expect, it } from 'vitest'
import { BREAK_ACTIVITIES, breakActivityAt, nextBreakIndex } from './breaks'

describe('break suggestion rotation', () => {
  it('starts deterministically from a seed', () => {
    expect(nextBreakIndex(null, 0)).toBe(0)
    expect(nextBreakIndex(null, 7)).toBe(7 % BREAK_ACTIVITIES.length)
  })

  it('never repeats the previous activity', () => {
    for (let seed = 0; seed < 20; seed += 1) {
      for (let prev = 0; prev < BREAK_ACTIVITIES.length; prev += 1) {
        expect(nextBreakIndex(prev, seed)).not.toBe(prev)
      }
    }
  })

  it('is deterministic for the same inputs', () => {
    expect(nextBreakIndex(2, 5)).toBe(nextBreakIndex(2, 5))
  })

  it('wraps around the list', () => {
    expect(breakActivityAt(0)).toBe(BREAK_ACTIVITIES[0])
    expect(breakActivityAt(BREAK_ACTIVITIES.length)).toBe(BREAK_ACTIVITIES[0])
    expect(breakActivityAt(-1)).toBe(BREAK_ACTIVITIES[BREAK_ACTIVITIES.length - 1])
  })
})
