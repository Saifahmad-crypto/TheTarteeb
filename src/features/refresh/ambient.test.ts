import { describe, expect, it } from 'vitest'
import { canAddSound, MAX_ACTIVE_SOUNDS, sleepTimerState, toggleSound } from './ambient'
import type { AmbientId } from '../../types'

const ids: AmbientId[] = ['rain', 'brown', 'white', 'pink', 'fan', 'wind']

describe('mix limit', () => {
  it('allows up to three sounds', () => {
    expect(canAddSound([], 'rain')).toBe(true)
    expect(canAddSound(['rain', 'brown'], 'white')).toBe(true)
    expect(canAddSound(['rain', 'brown', 'white'], 'pink')).toBe(false)
  })

  it('always allows one already playing', () => {
    expect(canAddSound(['rain', 'brown', 'white'], 'rain')).toBe(true)
    expect(MAX_ACTIVE_SOUNDS).toBe(3)
  })

  it('toggles a sound on and off', () => {
    expect(toggleSound([], 'rain')).toEqual(['rain'])
    expect(toggleSound(['rain'], 'rain')).toEqual([])
  })

  it('refuses a fourth sound', () => {
    const three: AmbientId[] = ['rain', 'brown', 'white']
    expect(toggleSound(three, 'pink')).toEqual(three)
  })

  it('never exceeds three through repeated toggles', () => {
    let active: AmbientId[] = []
    for (const id of ids) active = toggleSound(active, id)
    expect(active).toHaveLength(3)
  })
})

describe('sleep timer', () => {
  it('is off for 0 minutes', () => {
    expect(sleepTimerState(0, 0)).toEqual({ factor: 1, remainingSeconds: 0, finished: false })
  })

  it('is full volume until the last 10 seconds', () => {
    expect(sleepTimerState(0, 15).factor).toBe(1)
    expect(sleepTimerState(15 * 60 - 11, 15).factor).toBe(1)
  })

  it('fades over the last 10 seconds', () => {
    expect(sleepTimerState(15 * 60 - 5, 15).factor).toBeCloseTo(0.5)
    expect(sleepTimerState(15 * 60 - 1, 15).factor).toBeCloseTo(0.1)
  })

  it('finishes at zero', () => {
    expect(sleepTimerState(15 * 60, 15)).toEqual({ factor: 0, remainingSeconds: 0, finished: true })
    expect(sleepTimerState(20 * 60, 15).finished).toBe(true)
  })

  it('counts down the remaining seconds', () => {
    expect(sleepTimerState(60, 30).remainingSeconds).toBe(29 * 60)
  })
})
