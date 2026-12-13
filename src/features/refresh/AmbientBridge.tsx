import { useEffect, useRef } from 'react'
import { useSettings } from '../../hooks/useSettings'
import { useTimer } from '../../hooks/useTimer'
import { useNamazDay } from '../namaz/useNamazDay'
import { setPlaying } from './audioStore'
import { useRamadan } from '../ramadan/useRamadan'
import { ramadanTimesForDay } from '../../lib/ramadanTimes'

/**
 * App-wide bridge: honours "play on focus", "stop at break" and the existing
 * Namaz auto-pause preference for ambient sounds. No UI.
 */
export function AmbientBridge() {
  const { settings } = useSettings()
  const { state } = useTimer()
  const namaz = useNamazDay()
  const ramadan = useRamadan()
  const pausedForRamadan = useRef(false)
  const lastKey = useRef<string>('')
  const pausedForPrayer = useRef(false)

  const ambient = settings.refresh.ambient

  // React to focus/break transitions.
  useEffect(() => {
    const key = `${state.phase}:${state.status}`
    if (key === lastKey.current) return
    lastKey.current = key

    if (state.status === 'running' && state.phase === 'focus' && ambient.autoplayOnFocus) {
      void import('./audioEngine').then(async ({ startSound }) => {
        let played = false
        for (const id of ambient.active) {
          if (await startSound(id, ambient.mix[id])) played = true
        }
        if (played) setPlaying(true)
      })
    }
    if (state.status === 'running' && state.phase !== 'focus' && ambient.stopAtBreak) {
      void import('./audioEngine').then(({ stopAllSounds }) => {
        stopAllSounds()
        setPlaying(false)
      })
    }
  }, [state.phase, state.status, ambient])

  // Prayer pause reuses the Namaz auto-pause setting.
  useEffect(() => {
    if (!settings.namaz.autoPauseFocus) return
    const inMs = namaz.next?.inMs ?? Infinity
    if (inMs <= 0 && !pausedForPrayer.current) {
      pausedForPrayer.current = true
      void import('./audioEngine').then(({ stopAllSounds }) => {
        stopAllSounds()
        setPlaying(false)
      })
    }
    if (inMs > 0) pausedForPrayer.current = false
  }, [namaz.next?.inMs, settings.namaz.autoPauseFocus])

  // Phase 15: pause ambient sounds at sehri end / iftar during Ramadan.
  useEffect(() => {
    if (!settings.ramadan.pauseAtSehriIftar || !ramadan.active) return
    const nowMs = namaz.now.getTime()
    const times = ((): ReturnType<typeof ramadanTimesForDay> | null => {
      try {
        return ramadanTimesForDay(namaz.dayKey, settings.namaz, settings.ramadan)
      } catch {
        return null
      }
    })()
    if (!times) return
    const crossed = [times.sehriEnd, times.iftar].some(
      (at) => nowMs >= at.getTime() && nowMs - at.getTime() < 60_000
    )
    if (crossed && !pausedForRamadan.current) {
      pausedForRamadan.current = true
      void import('./audioEngine').then(({ stopAllSounds }) => {
        stopAllSounds()
        setPlaying(false)
      })
    }
    if (!crossed) pausedForRamadan.current = false
  }, [namaz.now, namaz.dayKey, ramadan.active, settings.ramadan, settings.namaz])

  return null
}
