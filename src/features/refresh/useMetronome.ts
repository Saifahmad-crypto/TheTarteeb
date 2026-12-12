import { useCallback, useEffect, useRef, useState } from 'react'
import { useSettings } from '../../hooks/useSettings'
import { startMetronome, type MetronomeHandle } from './audioEngine'
import { clampBpm, tapTempo } from './metronome'
import { setPlaying } from './audioStore'

export function useMetronome() {
  const { settings, updateSettings } = useSettings()
  const metro = settings.refresh.metronome
  const [running, setRunning] = useState(false)
  const [currentBeat, setCurrentBeat] = useState(0)
  const [, setTaps] = useState<number[]>([])
  const handleRef = useRef<MetronomeHandle | null>(null)
  const wakeRef = useRef<{ release: () => Promise<void> } | null>(null)

  const patch = useCallback(
    (next: Partial<typeof metro>) => {
      void updateSettings({ refresh: { ...settings.refresh, metronome: { ...metro, ...next } } })
    },
    [settings.refresh, metro, updateSettings]
  )

  const stop = useCallback(() => {
    handleRef.current?.stop()
    handleRef.current = null
    setRunning(false)
    setCurrentBeat(0)
    setPlaying(false)
    void wakeRef.current?.release().catch(() => undefined)
    wakeRef.current = null
  }, [])

  const start = useCallback(() => {
    if (running) return
    const handle = startMetronome({
      bpm: metro.bpm,
      beatsPerBar: metro.beatsPerBar,
      subdivision: metro.subdivision,
      accent: metro.accent,
      sound: metro.sound,
      volume: metro.volume,
      onBeat: (beat) => {
        setCurrentBeat(beat)
        if (metro.vibration && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(20)
        }
      }
    })
    if (!handle) return
    handleRef.current = handle
    setRunning(true)
    setPlaying(true)

    // Best-effort wake lock while the metronome runs.
    const nav = navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> } }
    if (nav.wakeLock) {
      void nav.wakeLock
        .request('screen')
        .then((lock) => {
          wakeRef.current = lock
        })
        .catch(() => undefined)
    }
  }, [running, metro])

  const tap = useCallback(() => {
    const now = Date.now()
    setTaps((previous) => {
      const recent = previous.filter((value) => now - value <= 2000)
      const nextTaps = [...recent, now].slice(-5)
      const bpm = tapTempo(nextTaps, now)
      if (bpm != null) patch({ bpm: clampBpm(bpm) })
      return nextTaps
    })
  }, [patch])

  useEffect(() => {
    return () => {
      handleRef.current?.stop()
      void wakeRef.current?.release().catch(() => undefined)
    }
  }, [])

  return { running, currentBeat, start, stop, tap, patch, metro }
}
