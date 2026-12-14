import type { ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { GraduationCap, MoonStars, Target } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { useSettings } from '../../hooks/useSettings'
import { todayKey } from '../../lib/dates'
import { goalMinutesForDate } from '../../lib/focusGoal'
import { ramadanTimesForDay } from '../../lib/ramadanTimes'
import { useNamazDay } from '../../features/namaz/useNamazDay'
import { countdownLabel } from '../../features/namaz/prayer'
import { useRamadan } from '../../features/ramadan/useRamadan'
import { isModuleOn } from '../../modules/registry'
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

function ClassChip({ onNavigate }: { onNavigate: Navigate }) {
  const { t } = useTranslation()
  const today = todayKey()
  const nextTime = useLiveQuery(async () => {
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
  }, [today])
  if (!nextTime) return null
  return (
    <Chip
      icon={<GraduationCap size={14} className="shrink-0 text-accent-text" aria-hidden="true" />}
      label={t('home.now.nextClass', { time: nextTime })}
      onClick={() => onNavigate('academics')}
    />
  )
}

function PrayerChip({ onNavigate }: { onNavigate: Navigate }) {
  const { t } = useTranslation()
  const day = useNamazDay()
  if (!day.next) return null
  return (
    <Chip
      icon={<MoonStars size={14} className="shrink-0 text-accent-text" aria-hidden="true" />}
      label={t('home.now.nextPrayer', {
        prayer: day.next.slot.label,
        time: countdownLabel(day.next.inMs)
      })}
      onClick={() => onNavigate('namaz')}
    />
  )
}

function RamadanChip({ onNavigate }: { onNavigate: Navigate }) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const { today, active } = useRamadan()
  if (!active) return null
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
  if (!label) return null
  return (
    <Chip
      icon={<MoonStars size={14} className="shrink-0 text-accent-text" aria-hidden="true" />}
      label={label}
      onClick={() => onNavigate('ramadan')}
    />
  )
}

function GoalChip({ onNavigate }: { onNavigate: Navigate }) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const today = todayKey()
  const goal = goalMinutesForDate(settings.focusGoalHistory, today)
  const done = useLiveQuery(async () => {
    const rows = await db.sessions.where('startedAt').startsWith(today).toArray()
    return rows.filter((s) => s.type === 'focus').reduce((sum, s) => sum + s.durationMinutes, 0)
  }, [today])
  if (goal == null) return null
  return (
    <Chip
      icon={<Target size={14} className="shrink-0 text-accent-text" aria-hidden="true" />}
      label={t('home.now.goal', { done: done ?? 0, goal })}
      onClick={() => onNavigate('focus')}
    />
  )
}

/**
 * "Now" strip (Phase 18b): at most three chips — next class, next prayer
 * (plus the Ramadan sehri/iftar chip while active), daily-goal chip.
 * Replaces the old separate quick chips; module-gated via the registry.
 */
export function NowStrip({ onNavigate }: { onNavigate: Navigate }) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const candidates: Array<{ id: string; node: ReactNode }> = []
  if (isModuleOn(settings.modules, 'academics')) {
    candidates.push({ id: 'class', node: <ClassChip onNavigate={onNavigate} /> })
  }
  if (isModuleOn(settings.modules, 'namaz')) {
    candidates.push({ id: 'prayer', node: <PrayerChip onNavigate={onNavigate} /> })
  }
  if (isModuleOn(settings.modules, 'ramadan')) {
    candidates.push({ id: 'ramadan', node: <RamadanChip onNavigate={onNavigate} /> })
  }
  if (settings.focusGoal.enabled) {
    candidates.push({
      id: 'goal',
      node: (
        <span className="contents">
          <GoalChip onNavigate={onNavigate} />
        </span>
      )
    })
  }
  if (candidates.length === 0) return null
  return (
    <div
      className="flex flex-wrap items-center gap-2"
      role="group"
      aria-label={t('home.quick.groupAria')}
    >
      {candidates.slice(0, 3).map((candidate) => (
        <span key={candidate.id} className="contents">
          {candidate.node}
        </span>
      ))}
    </div>
  )
}
