import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react'
import type { Settings } from '../types'
import { addSession } from '../db/sessions'
import { maybeAskNotificationPermission, notify, playChime, vibrate } from '../lib/feedback'
import { useSettings } from './useSettings'
import { useNamazDay } from '../features/namaz/useNamazDay'
import { isModuleOn } from '../modules/registry'
import { useRamadan } from '../features/ramadan/useRamadan'
import { ramadanTimesForDay } from '../lib/ramadanTimes'
import i18n from '../i18n'
import { storageKey } from '../lib/demo'

export const APP_TITLE = 'Tarteeb — Tarteeb-e-Sukoon'

const STORAGE_KEY = storageKey('tarteeb.timer.v2')

export type TimerPhase = 'focus' | 'short' | 'long'
export type TimerStatus = 'idle' | 'running' | 'paused'

export interface TimerState {
  phase: TimerPhase
  status: TimerStatus
  /** Planned length of the current phase */
  targetMs: number
  /** Remaining milliseconds (kept accurate from Date.now) */
  remainingMs: number
  /** Epoch ms when the running timer ends */
  endAt: number | null
  category: string
  linkedTaskId: number | null
  projectId: number | null
  guitarItemId: number | null
  /** ISO timestamp for the session currently being timed */
  startedAt: string | null
  focusCountInCycle: number
}

export interface StartOptions {
  phase?: TimerPhase
  category?: string
  linkedTaskId?: number | null
  projectId?: number | null
  guitarItemId?: number | null
}

export interface CompletionInfo {
  type: 'focus' | 'break'
  minutes: number
  category: string
}

export interface SavePrompt {
  minutes: number
}

export interface PrayerPause {
  key: string
  label: string
  at: Date
}

export function durationMsFor(phase: TimerPhase, settings: Settings): number {
  if (phase === 'short') return settings.shortBreakMinutes * 60_000
  if (phase === 'long') return settings.longBreakMinutes * 60_000
  return settings.focusMinutes * 60_000
}

export function phaseLabel(phase: TimerPhase): string {
  if (phase === 'short') return i18n.t('timer.phaseShort')
  if (phase === 'long') return i18n.t('timer.phaseLong')
  return i18n.t('timer.phaseFocus')
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

function fallbackState(): TimerState {
  return {
    phase: 'focus',
    status: 'idle',
    targetMs: 25 * 60_000,
    remainingMs: 25 * 60_000,
    endAt: null,
    category: 'Study',
    linkedTaskId: null,
    projectId: null,
    guitarItemId: null,
    startedAt: null,
    focusCountInCycle: 0
  }
}

function readPersisted(): TimerState {
  const fallback = fallbackState()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<TimerState>
    const phase: TimerPhase =
      parsed.phase === 'short' || parsed.phase === 'long' || parsed.phase === 'focus' ? parsed.phase : 'focus'
    const status: TimerStatus =
      parsed.status === 'running' || parsed.status === 'paused' || parsed.status === 'idle' ? parsed.status : 'idle'
    const targetMs = Number(parsed.targetMs)
    const remainingMs = Number(parsed.remainingMs)
    const endAt = parsed.endAt == null ? null : Number(parsed.endAt)
    const safeStatus = status === 'running' && endAt == null ? 'paused' : status
    return {
      phase,
      status: safeStatus,
      targetMs: Number.isFinite(targetMs) && targetMs > 0 ? targetMs : fallback.targetMs,
      remainingMs: Number.isFinite(remainingMs) && remainingMs >= 0 ? remainingMs : fallback.remainingMs,
      endAt: Number.isFinite(endAt) ? endAt : null,
      category: typeof parsed.category === 'string' && parsed.category.trim() ? parsed.category : 'Study',
      linkedTaskId: parsed.linkedTaskId == null ? null : Number(parsed.linkedTaskId),
      projectId: parsed.projectId == null ? null : Number(parsed.projectId),
      guitarItemId: parsed.guitarItemId == null ? null : Number(parsed.guitarItemId),
      startedAt: typeof parsed.startedAt === 'string' ? parsed.startedAt : null,
      focusCountInCycle: Number.isFinite(Number(parsed.focusCountInCycle)) ? Number(parsed.focusCountInCycle) : 0
    }
  } catch {
    return fallback
  }
}

interface TimerContextValue {
  state: TimerState
  settings: Settings
  completion: CompletionInfo | null
  savePrompt: SavePrompt | null
  prayerPause: PrayerPause | null
  resumeFromPrayer: () => void
  dismissPrayerPause: () => void
  start: (options?: StartOptions) => void
  pause: () => void
  resume: () => void
  reset: () => void
  skipBreak: () => void
  resolveSavePrompt: (save: boolean) => Promise<void>
  setCategory: (category: string) => void
  setLink: (link: { linkedTaskId: number | null; projectId: number | null; guitarItemId?: number | null }) => void
  dismissCompletion: () => void
}

const TimerContext = createContext<TimerContextValue | null>(null)

export function TimerProvider({ children }: { children: ReactNode }) {
  const { settings } = useSettings()
  const settingsRef = useRef(settings)
  settingsRef.current = settings

  const [state, setState] = useState<TimerState>(readPersisted)
  const stateRef = useRef(state)
  stateRef.current = state

  const [completion, setCompletion] = useState<CompletionInfo | null>(null)
  const [savePrompt, setSavePrompt] = useState<SavePrompt | null>(null)
  const savePromptRef = useRef(savePrompt)
  savePromptRef.current = savePrompt

  const [prayerPause, setPrayerPause] = useState<PrayerPause | null>(null)
  const namazDay = useNamazDay()
  const ramadan = useRamadan()
  const lastPrayerCheckRef = useRef(Date.now())
  const handledPrayerRef = useRef<string | null>(null)

  const finishingRef = useRef(false)
  const wakeRef = useRef<WakeLockSentinel | null>(null)

  const resetToFocus = useCallback(() => {
    const nowSettings = settingsRef.current
    const target = durationMsFor('focus', nowSettings)
    setState((current) => ({
      ...current,
      phase: 'focus',
      status: 'idle',
      targetMs: target,
      remainingMs: target,
      endAt: null,
      startedAt: null,
      category: nowSettings.categories.includes(current.category)
        ? current.category
        : nowSettings.categories[0] ?? 'Study'
    }))
  }, [])

  const finish = useCallback(async (silent = false) => {
    if (finishingRef.current) return
    const current = stateRef.current
    if (current.status !== 'running' || !current.endAt) return
    finishingRef.current = true

    const nowSettings = settingsRef.current
    const isFocus = current.phase === 'focus'
    const durationMinutes = Math.max(1, Math.round(current.targetMs / 60_000))
    const startedAt = current.startedAt ?? new Date(Date.now() - current.targetMs).toISOString()
    const endedAt = new Date().toISOString()

    try {
      await addSession({
        category: current.category,
        linkedTaskId: current.linkedTaskId,
        projectId: current.projectId,
        guitarItemId: current.guitarItemId,
        startedAt,
        endedAt,
        durationMinutes,
        type: isFocus ? 'focus' : 'break',
        completed: true
      })
    } catch {
      // If IndexedDB is briefly unavailable, still move the timer forward.
    }

    if (!silent) {
      if (nowSettings.sound) playChime()
      if (nowSettings.vibration) vibrate()
      notify(
        isFocus ? i18n.t('focus.completion.focus') : i18n.t('focus.completion.break'),
        isFocus
          ? i18n.t('focus.completion.focusBody', { minutes: durationMinutes, category: current.category })
          : i18n.t('focus.completion.breakBody')
      )
    }

    setCompletion({ type: isFocus ? 'focus' : 'break', minutes: durationMinutes, category: current.category })

    if (isFocus) {
      const count = current.focusCountInCycle + 1
      const phase: TimerPhase = count % Math.max(1, nowSettings.longBreakEvery) === 0 ? 'long' : 'short'
      const target = durationMsFor(phase, nowSettings)
      setState({
        ...current,
        phase,
        status: 'running',
        targetMs: target,
        remainingMs: target,
        endAt: Date.now() + target,
        startedAt: new Date().toISOString(),
        focusCountInCycle: count
      })
    } else {
      const target = durationMsFor('focus', nowSettings)
      setState({
        ...current,
        phase: 'focus',
        status: 'idle',
        targetMs: target,
        remainingMs: target,
        endAt: null,
        startedAt: null
      })
    }

    finishingRef.current = false
  }, [])

  // One-time restore: if the app was closed while a session was running.
  useEffect(() => {
    const current = stateRef.current
    if (current.status === 'running' && current.endAt != null && current.endAt <= Date.now()) {
      void finish(true)
    }
  }, [finish])

  // Keep the countdown honest even in a background tab.
  useEffect(() => {
    if (state.status !== 'running' || state.endAt == null) return
    const tick = () => {
      const remaining = Math.max(0, (stateRef.current.endAt ?? 0) - Date.now())
      setState((current) => (current.status === 'running' ? { ...current, remainingMs: remaining } : current))
      if (remaining <= 0) void finish()
    }
    tick()
    const id = window.setInterval(tick, 500)
    return () => window.clearInterval(id)
  }, [state.status, state.endAt, finish])

  // Auto-pause a running focus session exactly when a prayer starts.
  useEffect(() => {
    const nowMs = namazDay.now.getTime()
    const previous = lastPrayerCheckRef.current
    lastPrayerCheckRef.current = nowMs
    if (!isModuleOn(settingsRef.current.modules, 'namaz')) return
    if (!settingsRef.current.namaz.autoPauseFocus) return
    const current = stateRef.current
    if (current.status !== 'running' || current.phase !== 'focus') return

    const slot = namazDay.today.slots.find(
      (entry) => entry.time.getTime() > previous && entry.time.getTime() <= nowMs
    )
    if (!slot) return
    const key = `${namazDay.dayKey}:${slot.key}`
    if (handledPrayerRef.current === key) return
    handledPrayerRef.current = key

    setState((value) =>
      value.status === 'running' && value.phase === 'focus'
        ? {
            ...value,
            status: 'paused',
            remainingMs: Math.max(0, (value.endAt ?? Date.now()) - Date.now()),
            endAt: null
          }
        : value
    )
    setPrayerPause({ key, label: slot.label, at: slot.time })
  }, [namazDay.now, namazDay.dayKey, namazDay.today])

  // Phase 15: optionally pause at sehri end / iftar during Ramadan, reusing
  // the prayer-pause path (default on while Ramadan mode is active).
  useEffect(() => {
    if (!isModuleOn(settingsRef.current.modules, 'ramadan')) return
    if (!settingsRef.current.ramadan.pauseAtSehriIftar || !ramadan.active) return
    const nowMs = namazDay.now.getTime()
    const previous = lastPrayerCheckRef.current
    const current = stateRef.current
    if (current.status !== 'running' || current.phase !== 'focus') return
    const times = ((): ReturnType<typeof ramadanTimesForDay> | null => {
      try {
        return ramadanTimesForDay(namazDay.dayKey, settingsRef.current.namaz, settingsRef.current.ramadan)
      } catch {
        return null
      }
    })()
    if (!times) return
    const moments = [
      { key: 'sehri', label: i18n.t('ramadan.sehriEnds'), at: times.sehriEnd },
      { key: 'iftar', label: i18n.t('ramadan.iftar'), at: times.iftar }
    ]
    const moment = moments.find((entry) => entry.at.getTime() > previous && entry.at.getTime() <= nowMs)
    if (!moment) return
    const key = `${namazDay.dayKey}:ramadan-${moment.key}`
    if (handledPrayerRef.current === key) return
    handledPrayerRef.current = key
    setState((value) =>
      value.status === 'running' && value.phase === 'focus'
        ? {
            ...value,
            status: 'paused',
            remainingMs: Math.max(0, (value.endAt ?? Date.now()) - Date.now()),
            endAt: null
          }
        : value
    )
    setPrayerPause({ key, label: moment.label, at: moment.at })
  }, [namazDay.now, namazDay.dayKey, ramadan.active])

  // Idle timers follow changed durations from settings.
  useEffect(() => {
    setState((current) => {
      if (current.status !== 'idle') return current
      const target = durationMsFor(current.phase, settings)
      if (current.targetMs === target) return current
      return { ...current, targetMs: target, remainingMs: target, endAt: null, startedAt: null }
    })
  }, [settings.focusMinutes, settings.shortBreakMinutes, settings.longBreakMinutes, settings])

  // Keep the selected category valid when settings change.
  useEffect(() => {
    if (settings.categories.includes(state.category)) return
    setState((current) => ({ ...current, category: settings.categories[0] ?? 'Study' }))
  }, [settings.categories, state.category])

  // Persist so closing the tab mid-session is recoverable.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // private mode / quota — timer still works in memory
    }
  }, [state])

  // Countdown in the browser tab title.
  useEffect(() => {
    if (state.status === 'running') {
      const label = state.phase === 'focus' ? state.category : phaseLabel(state.phase)
      document.title = i18n.t('timer.tabTitle', { clock: formatClock(state.remainingMs), label })
    } else {
      document.title = APP_TITLE
    }
    return () => {
      document.title = APP_TITLE
    }
  }, [state.status, state.remainingMs, state.phase, state.category])

  // Screen Wake Lock while the timer runs, with a safe fallback.
  useEffect(() => {
    async function release() {
      try {
        await wakeRef.current?.release()
      } catch {
        // already released
      }
      wakeRef.current = null
    }

    async function acquire() {
      try {
        if (document.visibilityState !== 'visible') return
        if (!('wakeLock' in navigator) || wakeRef.current) return
        wakeRef.current = await navigator.wakeLock.request('screen')
        wakeRef.current.addEventListener('release', () => {
          wakeRef.current = null
        })
      } catch {
        // unsupported / denied — timer still runs
      }
    }

    if (state.status === 'running') void acquire()
    else void release()

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && stateRef.current.status === 'running') void acquire()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      void release()
    }
  }, [state.status])

  const start = useCallback((options?: StartOptions) => {
    maybeAskNotificationPermission()
    setState((current) => {
      if (current.status !== 'idle') return current
      const phase = options?.phase ?? current.phase
      const target = durationMsFor(phase, settingsRef.current)
      return {
        ...current,
        phase,
        status: 'running',
        targetMs: target,
        remainingMs: target,
        endAt: Date.now() + target,
        startedAt: new Date().toISOString(),
        category: options?.category ?? current.category,
        linkedTaskId: options?.linkedTaskId !== undefined ? options.linkedTaskId : current.linkedTaskId,
        projectId: options?.projectId !== undefined ? options.projectId : current.projectId,
        guitarItemId: options?.guitarItemId !== undefined ? options.guitarItemId : current.guitarItemId
      }
    })
  }, [])

  const pause = useCallback(() => {
    setState((current) => {
      if (current.status !== 'running' || current.endAt == null) return current
      return {
        ...current,
        status: 'paused',
        remainingMs: Math.max(0, current.endAt - Date.now()),
        endAt: null
      }
    })
  }, [])

  const resume = useCallback(() => {
    setState((current) => {
      if (current.status !== 'paused') return current
      return { ...current, status: 'running', endAt: Date.now() + Math.max(1000, current.remainingMs) }
    })
  }, [])

  const reset = useCallback(() => {
    const current = stateRef.current
    if (current.phase !== 'focus' || current.status === 'idle') {
      resetToFocus()
      return
    }
    const remaining =
      current.status === 'running' && current.endAt != null
        ? Math.max(0, current.endAt - Date.now())
        : current.remainingMs
    const elapsed = Math.max(0, current.targetMs - remaining)
    if (current.startedAt != null && elapsed >= 5 * 60_000) {
      setState({ ...current, status: 'paused', endAt: null, remainingMs: remaining })
      setSavePrompt({ minutes: Math.max(5, Math.floor(elapsed / 60_000)) })
      return
    }
    resetToFocus()
  }, [resetToFocus])

  const skipBreak = useCallback(() => {
    resetToFocus()
  }, [resetToFocus])

  const resolveSavePrompt = useCallback(
    async (save: boolean) => {
      const prompt = savePromptRef.current
      const current = stateRef.current
      setSavePrompt(null)
      if (save && prompt && current.startedAt != null) {
        try {
          await addSession({
            category: current.category,
            linkedTaskId: current.linkedTaskId,
            projectId: current.projectId,
            guitarItemId: current.guitarItemId,
            startedAt: current.startedAt,
            endedAt: new Date().toISOString(),
            durationMinutes: prompt.minutes,
            type: 'focus',
            completed: false
          })
        } catch {
          // ignore write failure and reset anyway
        }
      }
      resetToFocus()
    },
    [resetToFocus]
  )

  const setCategory = useCallback((category: string) => {
    setState((current) => (current.status === 'idle' ? { ...current, category } : current))
  }, [])

  const setLink = useCallback((link: { linkedTaskId: number | null; projectId: number | null; guitarItemId?: number | null }) => {
    setState((current) => (current.status === 'idle' ? { ...current, ...link } : current))
  }, [])

  const dismissCompletion = useCallback(() => setCompletion(null), [])

  const resumeFromPrayer = useCallback(() => {
    setPrayerPause(null)
    resume()
  }, [resume])

  const dismissPrayerPause = useCallback(() => {
    setPrayerPause(null)
  }, [])

  const value = useMemo<TimerContextValue>(
    () => ({
      state,
      settings,
      completion,
      savePrompt,
      prayerPause,
      resumeFromPrayer,
      dismissPrayerPause,
      start,
      pause,
      resume,
      reset,
      skipBreak,
      resolveSavePrompt,
      setCategory,
      setLink,
      dismissCompletion
    }),
    [
      state,
      settings,
      completion,
      savePrompt,
      prayerPause,
      resumeFromPrayer,
      dismissPrayerPause,
      start,
      pause,
      resume,
      reset,
      skipBreak,
      resolveSavePrompt,
      setCategory,
      setLink,
      dismissCompletion
    ]
  )

  return <TimerContext.Provider value={value}>{children}</TimerContext.Provider>
}

export function useTimer(): TimerContextValue {
  const context = useContext(TimerContext)
  if (!context) throw new Error('useTimer must be used inside TimerProvider')
  return context
}
