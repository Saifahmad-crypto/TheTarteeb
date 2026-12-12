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
let masterVolume = 0.8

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

/** Renders a loopable filtered-noise buffer for a sound. */
async function renderAmbient(kind: AmbientId): Promise<{ samples: Float32Array; sampleRate: number } | null> {
  const Ctor = getAudioContextCtor()
  if (!Ctor) return null
  const sampleRate = 22050
  const seconds = 4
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
        filter.type = 'highpass'
        filter.frequency.value = 1200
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
    const rendered = await offline.startRendering()
    return { samples: rendered.getChannelData(0), sampleRate }
  } catch {
    return null
  }
}

/** Starts (or resumes) one ambient sound at the given volume (0-100). */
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
  try {
    await voice.el.play()
  } catch {
    return false
  }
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
