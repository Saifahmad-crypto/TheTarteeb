import { describe, expect, it } from 'vitest'
import {
  beatAt,
  clampBpm,
  clickInterval,
  clicksBetween,
  secondsPerBeat,
  tapTempo
} from './metronome'

describe('secondsPerBeat', () => {
  it('is 1s at 60 BPM', () => {
    expect(secondsPerBeat(60)).toBe(1)
  })

  it('is 0.5s at 120 BPM', () => {
    expect(secondsPerBeat(120)).toBe(0.5)
  })

  it('clamps out-of-range BPM', () => {
    expect(secondsPerBeat(10)).toBe(secondsPerBeat(30))
    expect(secondsPerBeat(1000)).toBe(secondsPerBeat(300))
  })
})

describe('clickInterval', () => {
  it('halves for eighth-note subdivision', () => {
    expect(clickInterval(120, 'quarter')).toBe(0.5)
    expect(clickInterval(120, 'eighth')).toBe(0.25)
  })
})

describe('beatAt', () => {
  it('marks beat 1 of a 4/4 bar as accent', () => {
    const first = beatAt(0, 0, 120, 4, 'quarter', true)
    expect(first.spec.beat).toBe(0)
    expect(first.spec.accent).toBe(true)
    expect(beatAt(1, 0, 120, 4, 'quarter', true).spec.accent).toBe(false)
    expect(beatAt(4, 0, 120, 4, 'quarter', true).spec.accent).toBe(true)
  })

  it('no accent when accent is off', () => {
    expect(beatAt(0, 0, 120, 4, 'quarter', false).spec.accent).toBe(false)
  })

  it('handles 6/8 with eighth subdivision', () => {
    // 6/8: 6 beats per bar; eighths give 12 clicks per bar.
    const beat = beatAt(2, 0, 120, 6, 'eighth', true)
    expect(beat.spec.beat).toBe(1)
    expect(beat.spec.sub).toBe(0)
  })

  it('computes times from the start', () => {
    expect(beatAt(3, 10, 120, 4, 'quarter', true).time).toBe(11.5)
  })
})

describe('clicksBetween', () => {
  it('schedules only clicks in the window', () => {
    const clicks = clicksBetween(1, 2, 0, 120, 4, 'quarter', true)
    // interval 0.5 -> times 1.0, 1.5
    expect(clicks.map((c) => c.time)).toEqual([1, 1.5])
  })

  it('is empty for a zero-width window', () => {
    expect(clicksBetween(1, 1, 0, 120, 4, 'quarter', true)).toEqual([])
  })

  it('includes the accent on the downbeat', () => {
    const clicks = clicksBetween(0, 2.1, 0, 120, 4, 'quarter', true)
    expect(clicks.filter((c) => c.spec.accent).map((c) => c.time)).toEqual([0, 2])
  })
})

describe('tapTempo', () => {
  it('averages the last taps into BPM', () => {
    // Taps every 500ms -> 120 BPM.
    expect(tapTempo([0, 500, 1000, 1500], 1500)).toBe(120)
  })

  it('uses only the last 4 intervals', () => {
    // Last 5 taps: 400,800,1200,1700 -> intervals 400,400,400,500 -> avg 425ms.
    expect(tapTempo([0, 400, 800, 1200, 1700], 1700)).toBe(141)
  })

  it('returns null with fewer than two recent taps', () => {
    expect(tapTempo([], 1000)).toBeNull()
    expect(tapTempo([100], 100)).toBeNull()
  })

  it('resets after 2 seconds of silence', () => {
    // Old taps are ignored; only one recent tap remains.
    expect(tapTempo([0, 500], 5000)).toBeNull()
  })
})

describe('clampBpm', () => {
  it('clamps to 30-300 and rounds', () => {
    expect(clampBpm(10)).toBe(30)
    expect(clampBpm(1000)).toBe(300)
    expect(clampBpm(89.6)).toBe(90)
    expect(clampBpm(Number.NaN)).toBe(90)
  })
})
