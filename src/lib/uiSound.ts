const MUTE_KEY = 'tarteeb.soundMuted'
let sharedCtx: AudioContext | null = null

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!sharedCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (Ctor) sharedCtx = new Ctor()
  }
  if (sharedCtx && sharedCtx.state === 'suspended') {
    void sharedCtx.resume()
  }
  return sharedCtx
}

export function playUiSound(options?: { size?: 'small' | 'large'; side?: 'left' | 'right' | 'center' }) {
  if (typeof window === 'undefined') return
  if (localStorage.getItem(MUTE_KEY) === 'true') return

  const ctx = getCtx()
  if (!ctx) return

  const now = ctx.currentTime
  const size = options?.size ?? 'small'
  const side = options?.side ?? 'right'

  // Slight organic pitch variation (±4%)
  const jitter = 0.96 + Math.random() * 0.08
  const startFreq = (size === 'small' ? 520 : 280) * jitter
  const endFreq = (size === 'small' ? 780 : 420) * jitter

  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  const panner = ctx.createStereoPanner()

  osc.type = 'sine'
  osc.frequency.setValueAtTime(startFreq, now)
  osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.11)

  // ~35% max volume with soft envelope
  gain.gain.setValueAtTime(0.001, now)
  gain.gain.linearRampToValueAtTime(0.35, now + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14)

  panner.pan.setValueAtTime(side === 'left' ? -0.35 : side === 'right' ? 0.35 : 0, now)

  osc.connect(gain)
  gain.connect(panner)
  panner.connect(ctx.destination)

  osc.start(now)
  osc.stop(now + 0.15)
}
