import { useCallback, useEffect, useRef, useState } from 'react'
import type { AmbientId } from '../../types'
import { useSettings } from '../../hooks/useSettings'
import {
  audioSupported,
  getActiveSounds,
  setMasterVolume,
  setSoundVolume,
  startSound,
  stopAllSounds,
  stopSound
} from './audioEngine'
import { sleepTimerState } from './ambient'
import { setPlaying } from './audioStore'

export function useAmbientPlayer() {
  const { settings, updateSettings } = useSettings()
  const ambient = settings.refresh.ambient
  const [active, setActive] = useState<AmbientId[]>(() => getActiveSounds())
  const [remaining, setRemaining] = useState<number | null>(null)
  const timerRef = useRef<number | null>(null)
  const elapsedRef = useRef(0)

  const supported = audioSupported()

  const persist = useCallback(
    (next: Partial<typeof ambient> & { active?: AmbientId[] }) => {
      void updateSettings({ refresh: { ...settings.refresh, ambient: { ...ambient, ...next } } })
    },
    [settings, ambient, updateSettings]
  )

  const [soundError, setSoundError] = useState(false)

  const toggle = useCallback(
    async (id: AmbientId) => {
      if (active.includes(id)) {
        stopSound(id)
        const next = active.filter((entry) => entry !== id)
        setActive(next)
        if (next.length === 0) setPlaying(false)
        persist({ active: next })
        return
      }
      if (active.length >= 3) return
      const ok = await startSound(id, ambient.mix[id])
      if (!ok) {
        // Never fail silently: the row must tell the user nothing started.
        setSoundError(true)
        window.setTimeout(() => setSoundError(false), 4000)
        return
      }
      setSoundError(false)
      const next = [...active, id]
      setActive(next)
      setPlaying(true)
      persist({ active: next })
    },
    [active, ambient.mix, persist]
  )

  const stopAll = useCallback(() => {
    stopAllSounds()
    setActive([])
    setPlaying(false)
    setRemaining(null)
    if (timerRef.current) window.clearInterval(timerRef.current)
    timerRef.current = null
    elapsedRef.current = 0
    persist({ active: [] })
  }, [persist])

  const changeVolume = useCallback(
    (id: AmbientId, volume: number) => {
      setSoundVolume(id, volume)
      persist({ mix: { ...ambient.mix, [id]: volume } })
    },
    [ambient.mix, persist]
  )

  const changeMaster = useCallback(
    (volume: number) => {
      setMasterVolume(volume)
      persist({ master: volume })
    },
    [persist]
  )

  // Sleep timer countdown with a fade in the last 10 seconds.
  useEffect(() => {
    if (timerRef.current) window.clearInterval(timerRef.current)
    timerRef.current = null
    elapsedRef.current = 0
    if (ambient.sleepMinutes <= 0 || active.length === 0) {
      setRemaining(null)
      return
    }
    timerRef.current = window.setInterval(() => {
      elapsedRef.current += 1
      const state = sleepTimerState(elapsedRef.current, ambient.sleepMinutes)
      setRemaining(state.remainingSeconds)
      for (const id of active) {
        setSoundVolume(id, Math.round(ambient.mix[id] * state.factor))
      }
      if (state.finished) {
        stopAll()
      }
    }, 1000)
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current)
    }
  }, [ambient.sleepMinutes, ambient.mix, active, stopAll])

  // Release audio when the component unmounts and nothing should keep playing.
  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current)
    }
  }, [])

  return {
    supported,
    active,
    remaining,
    soundError,
    toggle,
    stopAll,
    changeVolume,
    changeMaster
  }
}
