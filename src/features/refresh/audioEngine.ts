import type { AmbientId } from '../../types'
import { encodeWav } from './wav'

/**
 * All audio is generated in the browser. Ambient sounds are rendered offline
 * (filtered noise) into a loopable WAV, then played with a looping
 * HTMLAudioElement so Android can keep them alive in the background and the
 * Media Session API can expose play/pause. The metronome is scheduled with an
 * AudioContext look-ahead clock (never setInterval alone).
 */

interface AmbientVoice {
  el: HTMLAudioElement
  url: string
}

const voices = new Map<AmbientId, AmbientVoice>()
const soundVolumes = new Map<AmbientId, number>()
const driftTimers = new Map<AmbientId, number>()
const driftFactors = new Map<AmbientId, number>()
let masterVolume = 0.8

function startDrift(kind: AmbientId, voice: AmbientVoice): void {
  stopDrift(kind)
  driftFactors.set(kind, 0.94 + Math.random() * 0.12)
  const timer = window.setInterval(() => {
    const target = effectiveVolume(soundVolumes.get(kind) ?? 100)
    const current = driftFactors.get(kind) ?? 1
    const walked = Math.max(0.85, Math.min(1.15, current + (Math.random() - 0.5) * 0.06))
    driftFactors.set(kind, walked)
    voice.el.volume = Math.max(0, Math.min(1, target * walked))
  }, 2500)
  driftTimers.set(kind, timer)
}

function stopDrift(kind: AmbientId): void {
  const timer = driftTimers.get(kind)
  if (timer != null) window.clearInterval(timer)
  driftTimers.delete(kind)
  driftFactors.delete(kind)
}

function effectiveVolume(volume: number): number {
  return Math.max(0, Math.min(1, (volume / 100) * masterVolume))
}

type AudioContextCtor = typeof AudioContext
function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor }
  return w.AudioContext ?? w.webkitAudioContext ?? null
}

export function audioSupported(): boolean {
  return (
    getAudioContextCtor() != null &&
    typeof window !== 'undefined' &&
    typeof window.Audio !== 'undefined'
  )
}

/** Noise sample generator (deterministic-ish, clamped to [-1, 1]). */
function fillNoise(data: Float32Array, color: AmbientId): void {
  let last = 0
  let b0 = 0
  let b1 = 0
  let b2 = 0
  for (let i = 0; i < data.length; i += 1) {
    const white = Math.random() * 2 - 1
    if (color === 'brown') {
      last = (last + 0.02 * white) / 1.02
      data[i] = last * 3.5
    } else if (color === 'pink') {
      b0 = 0.99765 * b0 + white * 0.099046
      b1 = 0.963 * b1 + white * 0.2965164
      b2 = 0.57 * b2 + white * 1.0526913
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.18
    } else {
      data[i] = white * 0.5
    }
  }
}

/**
 * Renders a long filtered-noise buffer for a sound.
 * 90 seconds at 22.05 kHz: long enough that the loop point is hard to
 * notice, and the tail is crossfaded into the head so wrapping is seamless.
 */
async function renderAmbient(kind: AmbientId): Promise<{ samples: Float32Array; sampleRate: number } | null> {
  const Ctor = getAudioContextCtor()
  if (!Ctor) return null
  const sampleRate = 22050
  const seconds = 90
  const length = sampleRate * seconds
  try {
    const offline = new OfflineAudioContext(1, length, sampleRate)
    const buffer = offline.createBuffer(1, length, sampleRate)
    const channel = buffer.getChannelData(0)
    fillNoise(channel, kind === 'rain' || kind === 'wind' || kind === 'fan' ? 'white' : kind)

    const source = offline.createBufferSource()
    source.buffer = buffer
    const filter = offline.createBiquadFilter()
    switch (kind) {
      case 'rain':
        // Gentle lowpass keeps body under the hiss; droplets below give it
        // a distinct identity from plain white noise.
        filter.type = 'lowpass'
        filter.frequency.value = 3800
        break
      case 'pink':
        // Warmer/darker than white: lowpass keeps the low weight, cuts hiss.
        filter.type = 'lowpass'
        filter.frequency.value = 1400
        break
      case 'fan':
        filter.type = 'lowpass'
        filter.frequency.value = 700
        break
      case 'wind':
        filter.type = 'bandpass'
        filter.frequency.value = 500
        filter.Q.value = 0.7
        break
      case 'brown':
        filter.type = 'lowpass'
        filter.frequency.value = 1000
        break
      default:
        filter.type = 'allpass'
    }
    const gain = offline.createGain()
    gain.gain.value = 0.9
    source.connect(filter).connect(gain).connect(offline.destination)
    source.start()

    // Rain identity: sparse droplet taps written straight into the buffer
    // (fast exponential-decay noise bursts at random positions), so it
    // reads as rain instead of generic static without a heavy node graph.
    if (kind === 'rain') {
      const dropLen = Math.floor(sampleRate * 0.07)
      for (let i = 0; i < 130; i++) {
        const at = Math.floor(Math.random() * (channel.length - dropLen))
        const peak = 0.25 + Math.random() * 0.55
        for (let j = 0; j < dropLen; j++) {
          const decay = Math.exp(-j / (dropLen * 0.12))
          channel[at + j] += (Math.random() * 2 - 1) * peak * decay
        }
      }
    }

    const rendered = await offline.startRendering()
    const samples = rendered.getChannelData(0)
    // Loudness-match every kind (RMS) so pink/brown are not buried under
    // white/rain hiss when switching sounds.
    let sumSquares = 0
    let peak = 0
    for (let i = 0; i < samples.length; i++) {
      const v = samples[i]
      sumSquares += v * v
      const abs = Math.abs(v)
      if (abs > peak) peak = abs
    }
    const rms = Math.sqrt(sumSquares / Math.max(1, samples.length))
    if (rms > 0) {
      const scale = Math.min(0.22 / rms, peak > 0 ? 0.95 / peak : 1)
      for (let i = 0; i < samples.length; i++) samples[i] *= scale
    }
    // Circular crossfade over the first 2 seconds: blend the tail into the
    // head so the loop point has no click or sudden silence.
    const fadeLen = Math.min(sampleRate * 2, Math.floor(samples.length / 4))
    for (let i = 0; i < fadeLen; i++) {
      const t = i / fadeLen
      samples[i] = samples[i] * t + samples[samples.length - fadeLen + i] * (1 - t)
    }
    return { samples, sampleRate }
  } catch {
    return null
  }
}

/**
 * Starts (or resumes) one ambient sound at the given volume (0-100).
 * Playback stays on HTMLAudioElement: on Android it keeps playing with the
 * screen locked (WebAudio contexts suspend there), and the 90-second
 * crossfaded buffer makes the element's loop restart inaudible.
 */
export async function startSound(kind: AmbientId, volume: number): Promise<boolean> {
  if (typeof window === 'undefined' || typeof window.Audio === 'undefined') return false
  let voice = voices.get(kind)
  if (!voice) {
    const rendered = await renderAmbient(kind)
    if (!rendered) return false
    const blob = encodeWav([rendered.samples], rendered.sampleRate)
    const url = URL.createObjectURL(blob)
    const el = new Audio(url)
    el.loop = true
    voice = { el, url }
    voices.set(kind, voice)
  }
  voice.el.volume = effectiveVolume(volume)
  soundVolumes.set(kind, volume)
  // Random start position every time, so the long loop never feels cyclic.
  try {
    if (Number.isFinite(voice.el.duration) && voice.el.duration > 2) {
      voice.el.currentTime = Math.random() * Math.max(1, voice.el.duration - 1)
    }
  } catch {
    // Seeking is best-effort.
  }
  try {
    await voice.el.play()
  } catch {
    return false
  }
  startDrift(kind, voice)
  updateMediaSession()
  return true
}

export function setSoundVolume(kind: AmbientId, volume: number): void {
  soundVolumes.set(kind, volume)
  const voice = voices.get(kind)
  if (voice) voice.el.volume = effectiveVolume(volume)
}

export function setMasterVolume(volume: number): void {
  masterVolume = Math.max(0, Math.min(1, volume / 100))
  for (const [kind, voice] of voices) {
    voice.el.volume = effectiveVolume(soundVolumes.get(kind) ?? 100)
  }
}

export function stopSound(kind: AmbientId): void {
  const voice = voices.get(kind)
  if (!voice) return
  stopDrift(kind)
  voice.el.pause()
  URL.revokeObjectURL(voice.url)
  voices.delete(kind)
  updateMediaSession()
}

export function stopAllSounds(): void {
  for (const kind of [...voices.keys()]) stopSound(kind)
}

export function activeSoundCount(): number {
  return voices.size
}

/** The sounds actually playing right now (not the remembered mix). */
export function getActiveSounds(): AmbientId[] {
  return [...voices.keys()]
}

function updateMediaSession(): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return
  const session = navigator.mediaSession
  if (voices.size === 0) {
    session.metadata = null
    session.playbackState = 'none'
    return
  }
  const kind = [...voices.keys()][0]
  session.metadata = new MediaMetadata({ title: `Tarteeb · ${kind}` })
  session.playbackState = 'playing'
  session.setActionHandler('pause', () => {
    for (const voice of voices.values()) voice.el.pause()
    session.playbackState = 'paused'
  })
  session.setActionHandler('play', () => {
    for (const voice of voices.values()) void voice.el.play().catch(() => undefined)
    session.playbackState = 'playing'
  })
}

/* ===================== Metronome ===================== */

export interface MetronomeHandle {
  stop: () => void
}

/**
 * Look-ahead scheduler. Schedules clicks ~100ms ahead on a 25ms timer using
 * AudioContext time, so the beat never drifts with the UI thread.
 */
export function startMetronome(
  options: {
    bpm: number
    beatsPerBar: number
    subdivision: 'quarter' | 'eighth'
    accent: boolean
    sound: 'click' | 'wood'
    volume: number
    onBeat: (beat: number) => void
  },
  scheduleAheadSeconds = 0.1,
  timerMs = 25
): MetronomeHandle | null {
  const Ctor = getAudioContextCtor()
  if (!Ctor) return null
  const ctx = new Ctor()
  void ctx.resume().catch(() => undefined)
  const startTime = ctx.currentTime + 0.1
  const interval = (60 / options.bpm) / (options.subdivision === 'eighth' ? 2 : 1)
  const perBeat = options.subdivision === 'eighth' ? 2 : 1
  let nextIndex = 0
  let timer: number | null = null

  const click = (time: number, accent: boolean) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = accent ? 1500 : options.sound === 'wood' ? 700 : 1000
    osc.type = options.sound === 'wood' ? 'triangle' : 'square'
    const peak = (options.volume / 100) * (accent ? 0.5 : 0.3)
    gain.gain.setValueAtTime(0.0001, time)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak), time + 0.001)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.06)
    osc.connect(gain).connect(ctx.destination)
    osc.start(time)
    osc.stop(time + 0.07)
  }

  const schedule = () => {
    while (startTime + nextIndex * interval < ctx.currentTime + scheduleAheadSeconds) {
      const time = startTime + nextIndex * interval
      const beat = Math.floor(nextIndex / perBeat) % options.beatsPerBar
      const sub = options.subdivision === 'eighth' ? nextIndex % 2 : 0
      click(time, options.accent && beat === 0 && sub === 0)
      const delay = Math.max(0, (time - ctx.currentTime) * 1000)
      window.setTimeout(() => options.onBeat(beat), delay)
      nextIndex += 1
    }
  }

  schedule()
  timer = window.setInterval(schedule, timerMs)

  return {
    stop: () => {
      if (timer != null) window.clearInterval(timer)
      timer = null
      void ctx.close().catch(() => undefined)
    }
  }
}
