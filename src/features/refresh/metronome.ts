/** Pure metronome scheduling maths. No audio, no timers. */

export interface BeatSpec {
  /** Seconds between beats (subdivision-aware). */
  interval: number
  /** Beat index within the bar (0-based). */
  beat: number
  /** Subdivision index within the beat (0 = main beat). */
  sub: number
  /** True for the first beat of the bar when accent is on. */
  accent: boolean
}

/** Seconds per beat at a given BPM. */
export function secondsPerBeat(bpm: number): number {
  const safe = Math.min(300, Math.max(30, bpm))
  return 60 / safe
}

/** Seconds between clicks, including the subdivision. */
export function clickInterval(bpm: number, subdivision: 'quarter' | 'eighth'): number {
  const beat = secondsPerBeat(bpm)
  return subdivision === 'eighth' ? beat / 2 : beat
}

/** A beat spec for the n-th click after `startTime`. */
export function beatAt(
  n: number,
  startTime: number,
  bpm: number,
  beatsPerBar: number,
  subdivision: 'quarter' | 'eighth',
  accent: boolean
): { time: number; spec: BeatSpec } {
  const interval = clickInterval(bpm, subdivision)
  const perBeat = subdivision === 'eighth' ? 2 : 1
  const beat = Math.floor(n / perBeat) % beatsPerBar
  const sub = subdivision === 'eighth' ? n % 2 : 0
  return {
    time: startTime + n * interval,
    spec: { interval, beat, sub, accent: accent && beat === 0 && sub === 0 }
  }
}

/** All click times in [from, to) for scheduling ahead. */
export function clicksBetween(
  from: number,
  to: number,
  startTime: number,
  bpm: number,
  beatsPerBar: number,
  subdivision: 'quarter' | 'eighth',
  accent: boolean
): Array<{ time: number; spec: BeatSpec }> {
  const interval = clickInterval(bpm, subdivision)
  const first = Math.max(0, Math.ceil((from - startTime) / interval - 1e-9))
  const result: Array<{ time: number; spec: BeatSpec }> = []
  for (let n = first; ; n += 1) {
    const { time, spec } = beatAt(n, startTime, bpm, beatsPerBar, subdivision, accent)
    if (time >= to) break
    if (time >= from) result.push({ time, spec })
  }
  return result
}

/**
 * Average of the last 4 tap intervals. Taps older than 2 seconds are ignored.
 * Returns null when fewer than 2 taps remain.
 */
export function tapTempo(taps: number[], now: number, resetAfterMs = 2000): number | null {
  const recent = taps.filter((tap) => now - tap <= resetAfterMs)
  const last = recent.slice(-5)
  if (last.length < 2) return null
  const intervals: number[] = []
  for (let i = 1; i < last.length; i += 1) intervals.push(last[i] - last[i - 1])
  const avg = intervals.reduce((sum, value) => sum + value, 0) / intervals.length
  if (avg <= 0) return null
  return Math.round(60000 / avg)
}

/** Clamp a BPM value to the supported range. */
export function clampBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) return 90
  return Math.min(300, Math.max(30, Math.round(bpm)))
}
