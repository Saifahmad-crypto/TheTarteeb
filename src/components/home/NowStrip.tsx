import type { ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { ArrowRight, Exam, GraduationCap, MoonStars, Target, Timer } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { useSettings } from '../../hooks/useSettings'
import { formatClock, useTimer } from '../../hooks/useTimer'
import { addDays, todayKey } from '../../lib/dates'
import { goalMinutesForDate } from '../../lib/focusGoal'
import { ramadanTimesForDay } from '../../lib/ramadanTimes'
import { useNamazDay } from '../../features/namaz/useNamazDay'
import { countdownLabel } from '../../features/namaz/prayer'
import { useRamadan } from '../../features/ramadan/useRamadan'
import { MODULES, isModuleOn, isOptionalModuleId } from '../../modules/registry'
import type { Page } from '../../types'

type Navigate = (page: Page, options?: { category?: string }) => void

function Chip({
  icon,
  label,
  onClick
}: {
  icon: ReactNode
  label: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-medium text-ink transition-colors hover:border-accent/40 hover:text-accent-text active:bg-surface-2 focus-ring"
    >
      {icon}
      <span className="whitespace-nowrap">{label}</span>
    </button>
  )
}

/**
 * "Now" strip (Phase 18b): at most three chips — next class, next prayer
 * (plus the Ramadan sehri/iftar chip while active), daily-goal chip.
 * Only chips with something to show are built, so the cap of three
 * always counts visible chips (review fix 1).
 */
export function NowStrip({ onNavigate }: { onNavigate: Navigate }) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const { state: timerState } = useTimer()
  const today = todayKey()

  const academicsOn = isModuleOn(settings.modules, 'academics')
  const namazOn = isModuleOn(settings.modules, 'namaz')
  const ramadanOn = isModuleOn(settings.modules, 'ramadan')

  const nextClassTime = useLiveQuery(
    async () => {
      if (!academicsOn) return null
      const weekday = new Date(`${today}T00:00:00`).getDay()
      const semester = (await db.semesters.toArray()).find((s) => s.isCurrent)
      const slots = semester?.id != null
        ? await db.slots.where('semesterId').equals(semester.id).toArray()
        : await db.slots.toArray()
      const now = new Date()
      const nowMinutes = now.getHours() * 60 + now.getMinutes()
      const upcoming = slots
        .filter((slot) => {
          if (slot.weekday !== weekday) return false
          const [h, m] = slot.startTime.split(':').map(Number)
          return h * 60 + m > nowMinutes
        })
        .sort((a, b) => a.startTime.localeCompare(b.startTime))
      return upcoming[0]?.startTime ?? null
    },
    [today, academicsOn]
  )

  const nextExam = useLiveQuery(
    async () => {
      if (!academicsOn) return null
      const rows = await db.exams.where('date').aboveOrEqual(today).toArray()
      if (rows.length === 0) return null
      rows.sort((a, b) => a.date.localeCompare(b.date))
      const exam = rows[0]
      const in30 = new Date(`${today}T00:00:00`).getTime() + 30 * 86_400_000
      if (new Date(`${exam.date}T00:00:00`).getTime() > in30) return null
      const subject = exam.subjectId != null ? await db.subjects.get(exam.subjectId) : undefined
      const days = Math.round(
        (new Date(`${exam.date}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime()) / 86_400_000
      )
      return { name: subject?.name ?? exam.customName ?? '', days }
    },
    [today, academicsOn]
  )

  // After 21:00, surface tomorrow's first class ("kal ki jhalak", extras 6).
  const tomorrowClass = useLiveQuery(
    async () => {
      if (!academicsOn || new Date().getHours() < 21) return null
      const tomorrow = addDays(today, 1)
      const weekday = new Date(`${tomorrow}T00:00:00`).getDay()
      const semester = (await db.semesters.toArray()).find((s) => s.isCurrent)
      const slots = semester?.id != null
        ? await db.slots.where('semesterId').equals(semester.id).toArray()
        : await db.slots.toArray()
      const tomorrowSlots = slots
        .filter((slot) => slot.weekday === weekday)
        .sort((a, b) => a.startTime.localeCompare(b.startTime))
      const first = tomorrowSlots[0]
      if (!first) return null
      const subject = await db.subjects.get(first.subjectId)
      return { time: first.startTime, subject: subject?.name ?? '' }
    },
    [today, academicsOn]
  )

  const namazDay = useNamazDay()
  const ramadan = useRamadan()
  const goal = settings.focusGoal.enabled ? goalMinutesForDate(settings.focusGoalHistory, today) : null
  const goalDone = useLiveQuery(
    async () => {
      if (goal == null) return 0
      const rows = await db.sessions.where('startedAt').startsWith(today).toArray()
      return rows.filter((s) => s.type === 'focus').reduce((sum, s) => sum + s.durationMinutes, 0)
    },
    [today, goal]
  )

  const chips: Array<{ id: string; node: ReactNode }> = []

  if (nextClassTime) {
    chips.push({
      id: 'class',
      node: (
        <Chip
          icon={<GraduationCap size={14} className="shrink-0 text-accent-text" aria-hidden="true" />}
          label={t('home.now.nextClass', { time: nextClassTime })}
          onClick={() => onNavigate('academics')}
        />
      )
    })
  }

  if (namazOn && namazDay.next) {
    chips.push({
      id: 'prayer',
      node: (
        <Chip
          icon={<MoonStars size={14} className="shrink-0 text-accent-text" aria-hidden="true" />}
          label={t('home.now.nextPrayer', {
            prayer: namazDay.next.slot.label,
            time: countdownLabel(namazDay.next.inMs)
          })}
          onClick={() => onNavigate('namaz')}
        />
      )
    })
  }

  if (ramadanOn && ramadan.active) {
    let label: string | null = null
    try {
      const times = ramadanTimesForDay(today, settings.namaz, settings.ramadan)
      const now = new Date()
      const fmt = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
      if (times.sehriEnd >= now) label = t('home.now.sehriEnds', { time: fmt(times.sehriEnd) })
      else if (times.iftar >= now) label = t('home.now.iftar', { time: fmt(times.iftar) })
    } catch {
      label = null
    }
    if (label) {
      chips.push({
        id: 'ramadan',
        node: (
          <Chip
            icon={<MoonStars size={14} className="shrink-0 text-accent-text" aria-hidden="true" />}
            label={label}
            onClick={() => onNavigate('ramadan')}
          />
        )
      })
    }
  }

  if (nextExam) {
    chips.push({
      id: 'exam',
      node: (
        <Chip
          icon={<Exam size={14} className="shrink-0 text-accent-text" aria-hidden="true" />}
          label={t('home.now.exam', { name: nextExam.name, days: nextExam.days })}
          onClick={() => onNavigate('academics', { category: 'exams' })}
        />
      )
    })
  }

  if (timerState.status === 'running') {
    chips.push({
      id: 'timer',
      node: (
        <Chip
          icon={<Timer size={14} className="shrink-0 text-accent-text" aria-hidden="true" />}
          label={t('home.now.timer', { time: formatClock(timerState.remainingMs) })}
          onClick={() => onNavigate('focus')}
        />
      )
    })
  }

  if (tomorrowClass) {
    chips.push({
      id: 'tomorrow',
      node: (
        <Chip
          icon={<GraduationCap size={14} className="shrink-0 text-accent-text" aria-hidden="true" />}
          label={t('home.now.tomorrowClass', {
            time: tomorrowClass.time,
            subject: tomorrowClass.subject
          })}
          onClick={() => onNavigate('academics')}
        />
      )
    })
  }

  if (goal != null) {
    chips.push({
      id: 'goal',
      node: (
        <Chip
          icon={<Target size={14} className="shrink-0 text-accent-text" aria-hidden="true" />}
          label={t('home.now.goal', { done: goalDone ?? 0, goal })}
          onClick={() => onNavigate('focus')}
        />
      )
    })
  }

  const continueId = [...Object.entries(settings.modules.lastUsed)]
    .filter(([id]) => isOptionalModuleId(id) && isModuleOn(settings.modules, id))
    .sort((a, b) => (a[1] < b[1] ? 1 : -1))[0]?.[0]
  if (continueId && isOptionalModuleId(continueId)) {
    const definition = MODULES[continueId]
    const targetPage = definition.routes[0]
    if (targetPage) {
      chips.push({
        id: 'continue',
        node: (
          <Chip
            icon={<ArrowRight size={14} className="shrink-0 text-accent-text" aria-hidden="true" />}
            label={t('home.now.continue', { module: t(definition.labelKey) })}
            onClick={() => onNavigate(targetPage)}
          />
        )
      })
    }
  }

  if (chips.length === 0) return null
  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="group"
      aria-label={t('home.quick.groupAria')}
    >
      {chips.slice(0, 3).map((chip) => (
        <span key={chip.id} className="contents">
          {chip.node}
        </span>
      ))}
    </div>
  )
}
