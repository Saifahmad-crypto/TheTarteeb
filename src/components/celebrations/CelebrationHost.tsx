import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { Check, X } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { useSettings } from '../../hooks/useSettings'
import { isoToDateKey, todayKey } from '../../lib/dates'
import { habitStreaks } from '../../lib/habits'
import { goalMinutesForDate } from '../../lib/focusGoal'
import {
  completedSlotsToday,
  newlyEarned,
  shouldCelebrateThree,
  subjectFullyStudied,
  subscribeFirstBackup,
  type MilestoneKey
} from '../../lib/celebrations'
import { Confetti } from './Confetti'
import { cn } from '../../lib/cn'

interface Toast {
  id: number
  text: string
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false
  )
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(media.matches)
    media.addEventListener?.('change', onChange)
    return () => media.removeEventListener?.('change', onChange)
  }, [])
  return reduced
}

/**
 * App-wide celebration watcher. Detectors in lib/celebrations only read
 * planner data — worship and money data can never trigger a celebration.
 */
export function CelebrationHost() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const celebrations = settings.celebrations
  const reducedMotion = useReducedMotion()
  const today = todayKey()
  const [toasts, setToasts] = useState<Toast[]>([])
  const [confettiKey, setConfettiKey] = useState(0)
  const firedThreeRef = useRef<string | null>(null)
  const toastIdRef = useRef(0)

  const habits = useLiveQuery(
    async () =>
      (await db.items.where('kind').equals('habit').toArray()).filter((item) => !item.archived),
    []
  ) ?? []
  const scheduledToday = useLiveQuery(
    () => db.items.where('scheduledFor').equals(today).toArray(),
    [today]
  ) ?? []
  const focusSessions = useLiveQuery(
    () => db.sessions.where('type').equals('focus').filter((session) => session.completed).count(),
    []
  ) ?? 0
  const todayFocusMinutes = useLiveQuery(async () => {
    const rows = await db.sessions
      .where('type')
      .equals('focus')
      .filter((session) => session.completed && isoToDateKey(session.startedAt) === today)
      .toArray()
    return rows.reduce((sum, session) => sum + session.durationMinutes, 0)
  }, [today]) ?? 0
  const goalToday = goalMinutesForDate(settings.focusGoalHistory, today)
  const firedGoalRef = useRef<string | null>(null)
  const habitLogs = useLiveQuery(async () => {
    if (habits.length === 0) return []
    return db.habitLogs.where('habitId').anyOf(habits.map((habit) => habit.id)).toArray()
  }, [habits.map((habit) => habit.id).join(',')]) ?? []
  const chapters = useLiveQuery(() => db.syllabusChapters.toArray(), []) ?? []

  function pushToast(text: string) {
    const id = ++toastIdRef.current
    setToasts((current) => [...current.slice(-1), { id, text }])
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 6000)
  }

  function vibrate() {
    if (!settings.vibration) return
    try {
      navigator.vibrate?.(15)
    } catch {
      // Haptics are best-effort.
    }
  }

  function milestoneText(key: MilestoneKey): string {
    switch (key) {
      case 'firstFocus':
        return t('celebrations.firstFocus')
      case 'firstAllHabits':
        return t('celebrations.firstAllHabits')
      case 'syllabus100':
        return t('celebrations.syllabus100')
      default: {
        const days = Number(key.replace('streak', ''))
        return t('celebrations.streak', { days })
      }
    }
  }

  // 3/3 celebration, once per day.
  const completed = completedSlotsToday(scheduledToday, today)
  useEffect(() => {
    if (!shouldCelebrateThree(celebrations, completed, today)) return
    if (firedThreeRef.current === today) return
    firedThreeRef.current = today
    void updateSettings({ celebrations: { ...celebrations, lastThreeDate: today } })
    if (!reducedMotion) setConfettiKey((key) => key + 1)
    vibrate()
    pushToast(t('celebrations.toastThree'))
    const card = document.getElementById('todays-three-card')
    if (card && !reducedMotion) {
      card.classList.add('three-pulse')
      window.setTimeout(() => card.classList.remove('three-pulse'), 950)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [completed, today, celebrations.enabled, celebrations.lastThreeDate, reducedMotion])

  // Daily focus goal reached, once per day.
  useEffect(() => {
    if (!celebrations.enabled) return
    if (goalToday == null || todayFocusMinutes < goalToday) return
    if (celebrations.goalMetDate === today || firedGoalRef.current === today) return
    firedGoalRef.current = today
    void updateSettings({ celebrations: { ...celebrations, goalMetDate: today } })
    if (!reducedMotion) setConfettiKey((key) => key + 1)
    vibrate()
    pushToast(t('celebrations.goalMet', { minutes: goalToday }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayFocusMinutes, goalToday, today, celebrations.enabled, celebrations.goalMetDate, reducedMotion])

  // Data milestones, each once. While celebrations are off they are marked
  // seen silently so re-enabling does not replay old moments.
  const doneToday = new Set(
    habitLogs.filter((log) => log.date === today && log.status === 'done').map((log) => log.habitId)
  )
  const allHabitsToday = habits.length > 0 && habits.every((habit) => doneToday.has(habit.id))
  let maxStreak = 0
  for (const habit of habits) {
    const result = habitStreaks(
      habit,
      habitLogs.filter((log) => log.habitId === habit.id),
      { today, weekStartsOn: settings.weekStartsOn }
    )
    if (result.current > maxStreak) maxStreak = result.current
  }
  const bySubject = new Map<number, string[]>()
  for (const chapter of chapters) {
    const list = bySubject.get(chapter.subjectId) ?? []
    list.push(chapter.status)
    bySubject.set(chapter.subjectId, list)
  }
  const syllabusComplete = [...bySubject.values()].some((statuses) => subjectFullyStudied(statuses))

  useEffect(() => {
    const earned = newlyEarned({
      settings: celebrations,
      focusSessions,
      allHabitsToday,
      maxHabitStreak: maxStreak,
      hasBackup: celebrations.firstBackup,
      syllabusComplete
    }).filter((key) => key !== 'firstBackup')
    if (earned.length === 0) return
    const next = { ...celebrations }
    for (const key of earned) (next as Record<string, unknown>)[key] = true
    void updateSettings({ celebrations: next })
    if (!celebrations.enabled) return
    for (const key of earned) pushToast(milestoneText(key))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusSessions, allHabitsToday, maxStreak, syllabusComplete, celebrations.enabled, celebrations.firstFocus, celebrations.firstAllHabits, celebrations.syllabus100])

  // First backup (backup.ts already marks the flag before emitting).
  const celebrationsEnabled = celebrations.enabled
  useEffect(
    () =>
      subscribeFirstBackup(() => {
        if (celebrationsEnabled) pushToast(t('celebrations.firstBackup'))
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [celebrations.enabled]
  )

  if (toasts.length === 0 && confettiKey === 0) return null

  return (
    <>
      {confettiKey > 0 && !reducedMotion && <Confetti key={confettiKey} />}
      <div className="fixed inset-x-4 bottom-24 z-[58] mx-auto flex max-w-md flex-col items-stretch gap-2" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              'flex min-h-[44px] items-center gap-2.5 rounded-xs border border-accent/40 bg-surface px-3.5 py-2.5 shadow-paper',
              !reducedMotion && 'animate-rise'
            )}
          >
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-text" aria-hidden="true">
              <Check size={15} weight="bold" />
            </span>
            <p className="min-w-0 flex-1 label-text leading-relaxed text-ink">{toast.text}</p>
            <button
              type="button"
              aria-label={t('celebrations.dismiss')}
              onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:text-ink focus-ring"
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </>
  )
}
