import { useEffect, useMemo, useRef, useState } from 'react'
import { storageKey } from '../lib/demo'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import {
  ArrowClockwise,
  CheckCircle,
  LinkSimple,
  Pause,
  Play,
  SkipForward,
  SpeakerHigh,
  Timer
} from '@phosphor-icons/react'
import { db } from '../db/db'
import { addPracticeLog } from '../db/guitar'
import { addItem, scheduleToday } from '../db/actions'
import { useTimer } from '../hooks/useTimer'
import { isoToDateKey, timeOf, todayKey } from '../lib/dates'
import { formatMinutes } from '../lib/stats'
import { goalMinutesForDate } from '../lib/focusGoal'
import { cn } from '../lib/cn'
import { Card, SectionLabel } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { TimerRing } from '../components/focus/TimerRing'
import { useSettings } from '../hooks/useSettings'
import { BreakSuggestionCard } from '../features/refresh/BreakSuggestionCard'
import { isModuleOn } from '../modules/registry'

export function FocusPage({
  presetCategory = null,
  onNavigate
}: {
  presetCategory?: string | null
  onNavigate?: (page: 'refresh', options?: { category?: string }) => void
}) {
  const { t } = useTranslation()
  const { updateSettings } = useSettings()
  const appliedPreset = useRef<string | null>(null)
  const [parked, setParked] = useState<Array<{ id: number; title: string }>>([])
  const [parkText, setParkText] = useState('')
  const {
    state,
    settings,
    completion,
    savePrompt,
    start,
    pause,
    resume,
    reset,
    skipBreak,
    resolveSavePrompt,
    setCategory,
    setLink,
    dismissCompletion
  } = useTimer()
  const today = todayKey()

  const tasks = useLiveQuery(async () => {
    const rows = await db.items.toArray()
    return rows
      .filter((item) => !item.done && (item.kind === 'task' || item.kind === 'deadline' || item.kind === 'learning' || item.kind === 'lecture'))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, []) ?? []

  const projects = useLiveQuery(async () => {
    const rows = await db.items.toArray()
    return rows
      .filter((item) => item.kind === 'project' && !item.done)
      .sort((a, b) => a.title.localeCompare(b.title))
  }, []) ?? []

  const guitarItems = useLiveQuery(async () => {
    const [its, mods] = await Promise.all([db.guitarItems.toArray(), db.guitarModules.toArray()])
    const moduleTitle = new Map(mods.map((m) => [m.id, m.title]))
    return its
      .map((item) => ({ item, label: `${moduleTitle.get(item.moduleId) ?? ''} · ${item.title}` }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, []) ?? []
  const [logBpm, setLogBpm] = useState('')
  const [logMetricLabel, setLogMetricLabel] = useState('')
  const [logMetricValue, setLogMetricValue] = useState('')
  const [logSaved, setLogSaved] = useState(false)
  const [sessionNote, setSessionNote] = useState('')

  // One line after a session, kept with the day's notes (idea 6).
  async function saveSessionNote() {
    const clean = sessionNote.trim()
    if (!clean) return
    const existing = await db.dailyNotes.where('date').equals(today).first()
    if (existing?.id != null) {
      await db.dailyNotes.update(existing.id, {
        note: `${existing.note}\n${clean}`.trim(),
        updatedAt: new Date().toISOString()
      })
    } else {
      await db.dailyNotes.add({ date: today, note: clean, updatedAt: new Date().toISOString() })
    }
    setSessionNote('')
  }

  const todaySessions = useLiveQuery(async () => {
    const rows = await db.sessions.toArray()
    return rows
      .filter((session) => session.type === 'focus' && isoToDateKey(session.startedAt) === today)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
  }, [today]) ?? []

  const todayMinutes = todaySessions.reduce((sum, session) => sum + session.durationMinutes, 0)
  const linkValue =
    state.linkedTaskId != null
      ? `task:${state.linkedTaskId}`
      : state.projectId != null
        ? `project:${state.projectId}`
        : ''
  const idle = state.status === 'idle'
  const isBreak = state.phase !== 'focus'
  const active = state.status !== 'idle'
  const categories = useMemo(
    () => (settings.categories.length > 0 ? settings.categories : ['Study']),
    [settings.categories]
  )

  // Desk hotspot /focus?c=Guitar — preselect once, without touching a running session.
  useEffect(() => {
    if (!presetCategory || state.status !== 'idle') return
    if (appliedPreset.current === presetCategory) return
    const match = categories.find((category) => category.toLowerCase() === presetCategory.toLowerCase())
    if (!match) return
    appliedPreset.current = presetCategory
    setCategory(match)
  }, [presetCategory, state.status, categories, setCategory])

  // Clear parked thoughts when a fresh session starts.
  useEffect(() => {
    if (state.status === 'running' && state.remainingMs === state.targetMs) setParked([])
  }, [state.status, state.remainingMs, state.targetMs])

  async function parkThought() {
    const clean = parkText.trim()
    if (!clean) return
    const id = await addItem('task', clean, {
      note: t('focus.parkedTag', { category: state.category })
    })
    setParked((previous) => [...previous, { id, title: clean }])
    setParkText('')
  }

  async function handleParked(id: number, action: 'later' | 'today' | 'project') {
    if (action === 'today') await scheduleToday(id)
    setParked((previous) => previous.filter((entry) => entry.id !== id))
  }

  const isGuitar = state.category?.toLowerCase() === 'guitar'
  const guitarOn = isModuleOn(settings.modules, 'guitar')

  useEffect(() => {
    if (state.status !== 'running') {
      document.title = 'Tarteeb'
      return
    }
    const totalSec = Math.max(0, Math.ceil(state.remainingMs / 1000))
    const mm = String(Math.floor(totalSec / 60)).padStart(2, '0')
    const ss = String(totalSec % 60).padStart(2, '0')
    document.title = `${mm}:${ss} · Tarteeb`
    return () => {
      document.title = 'Tarteeb'
    }
  }, [state.status, state.remainingMs])

  // Remembered guitar item preselects when the Guitar category is chosen.
  useEffect(() => {
    if (!guitarOn || !isGuitar || !idle || state.guitarItemId != null) return
    try {
      const remembered = Number(window.localStorage.getItem(storageKey('tarteeb.lastGuitarItem')))
      if (Number.isInteger(remembered) && remembered > 0) {
        setLink({ linkedTaskId: state.linkedTaskId, projectId: state.projectId, guitarItemId: remembered })
      }
    } catch {
      // storage blocked; picker stays manual
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGuitar, idle])

  return (
    <div className="space-y-5">
      {completion && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 rounded-[6px] border border-accent/35 bg-accent-soft px-4 py-3"
        >
          <CheckCircle size={20} weight="fill" className="shrink-0 text-accent-text" />
          <div className="min-w-0 flex-1">
            <p className="label-text font-medium text-ink">
              {completion.type === 'focus' ? t('focus.completion.focus') : t('focus.completion.break')}
            </p>
            <p className="mt-0.5 label-text text-muted">
              {completion.type === 'focus'
                ? t('focus.completion.focusBody', {
                    minutes: completion.minutes,
                    category: completion.category
                  })
                : t('focus.completion.breakBody')}
            </p>
            {completion.type === 'focus' && (
              <form
                className="mt-2 flex items-center gap-2"
                onSubmit={(event) => {
                  event.preventDefault()
                  void saveSessionNote()
                }}
              >
                <Input
                  value={sessionNote}
                  onChange={(event) => setSessionNote(event.target.value)}
                  placeholder={t('focus.sessionNote')}
                  aria-label={t('focus.sessionNote')}
                  maxLength={200}
                  className="h-11 min-w-0 flex-1"
                />
                <Button type="submit" size="sm" disabled={!sessionNote.trim()}>
                  {t('common.save')}
                </Button>
              </form>
            )}
            {completion.type === 'focus' && (
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() => {
                    dismissCompletion()
                    start({ phase: 'short', category: state.category })
                  }}
                >
                  {t('focus.quickBreak')}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => dismissCompletion()}>
                  {t('focus.quickDone')}
                </Button>
              </div>
            )}
            {completion.type === 'focus' &&
              guitarOn &&
              completion.category.toLowerCase() === 'guitar' &&
              state.guitarItemId != null && (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Input
                    type="number"
                    inputMode="numeric"
                    value={logBpm}
                    onChange={(event) => setLogBpm(event.target.value)}
                    placeholder={t('guitar.logBpm')}
                    aria-label={t('guitar.logBpm')}
                    className="min-h-[44px] w-24"
                  />
                  <Input
                    value={logMetricLabel}
                    onChange={(event) => setLogMetricLabel(event.target.value)}
                    placeholder={t('guitar.logMetricLabel')}
                    aria-label={t('guitar.logMetricLabel')}
                    className="min-h-[44px] min-w-[10rem] flex-1"
                  />
                  <Input
                    type="number"
                    inputMode="decimal"
                    value={logMetricValue}
                    onChange={(event) => setLogMetricValue(event.target.value)}
                    placeholder={t('guitar.logMetricValue')}
                    aria-label={t('guitar.logMetricValue')}
                    className="min-h-[44px] w-24"
                  />
                  <Button
                    size="sm"
                    onClick={() => {
                      const linked = guitarItems.find((g) => g.item.id === state.guitarItemId)?.item
                      void addPracticeLog({
                        date: todayKey(),
                        minutes: completion.minutes,
                        itemId: state.guitarItemId,
                        moduleId: linked?.moduleId ?? null,
                        bpm: logBpm ? Number(logBpm) : (linked?.targetBpm ?? settings.refresh.metronome.bpm),
                        metricLabel: logMetricLabel,
                        metricValue: logMetricValue ? Number(logMetricValue) : null
                      }).then(() => {
                        setLogSaved(true)
                        window.setTimeout(() => setLogSaved(false), 2500)
                      })
                    }}
                  >
                    {t('guitar.logSave')}
                  </Button>
                  {logSaved && (
                    <span role="status" className="label-text text-success">
                      {t('guitar.logSaved')}
                    </span>
                  )}
                </div>
              )}
          </div>
          <button
            type="button"
            onClick={dismissCompletion}
            className="shrink-0 label-text uppercase tracking-label text-accent-text transition-colors hover:text-accent-text-hover focus-ring"
          >
            {t('focus.ok')}
          </button>
        </div>
      )}

      <Card className="rounded-[6px]">
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div>
            <SectionLabel>{t('focus.pomodoro')}</SectionLabel>
            <h2 className="mt-2 font-display text-[1.3125rem] leading-tight">
              {isBreak ? t('focus.breakHeading') : t('focus.focusHeading')}
            </h2>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[2px] border border-line px-2 py-1 label-text text-label">
            <Timer size={12} /> {t('focus.todayMinutes', { time: formatMinutes(todayMinutes) })}
          </span>
          {guitarOn && isGuitar && (
            <a
              href="#/guitar"
              className="focus-ring inline-flex min-h-[44px] shrink-0 items-center label-text font-medium text-accent-text"
            >
              {t('guitar.openTracker')}
            </a>
          )}
        </div>

        {goalMinutesForDate(settings.focusGoalHistory, today) != null && (
          <GoalRing
            done={todayMinutes}
            goal={goalMinutesForDate(settings.focusGoalHistory, today) as number}
            label={t('focus.goalRingLabel', {
              done: todayMinutes,
              goal: goalMinutesForDate(settings.focusGoalHistory, today) as number
            })}
          />
        )}

        <div className="px-4 pt-5">
          <TimerRing
            phase={state.phase}
            remainingMs={state.remainingMs}
            targetMs={state.targetMs}
            category={state.category}
          />
          {idle && (
            <div className="mt-4 flex justify-center gap-2">
              {[25, 45, 60].map((mins) => {
                const active = settings.focusMinutes === mins
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => void updateSettings({ focusMinutes: mins })}
                    aria-pressed={active}
                    className={cn(
                      'rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-ring',
                      active
                        ? 'border-accent bg-accent-soft text-accent-text'
                        : 'border-line text-muted hover:border-accent/40 hover:text-ink'
                    )}
                  >
                    {mins}m
                  </button>
                )
              })}
            </div>
          )}
        </div>

        <div className="px-4 pt-5">
          {guitarOn && isGuitar && guitarItems.length > 0 && (
            <label className="mt-3 block">
              <span className="mb-1.5 flex items-center gap-1.5 label-text uppercase tracking-label text-label">
                <LinkSimple size={12} /> {t('guitar.whatPractising')}
              </span>
              <select
                value={state.guitarItemId != null ? String(state.guitarItemId) : ''}
                disabled={!idle}
                onChange={(event) => {
                  const value = event.target.value ? Number(event.target.value) : null
                  setLink({ linkedTaskId: state.linkedTaskId, projectId: state.projectId, guitarItemId: value })
                  if (value != null) {
                    try {
                      window.localStorage.setItem(storageKey('tarteeb.lastGuitarItem'), String(value))
                    } catch {
                      // best-effort
                    }
                  }
                }}
                aria-label={t('guitar.whatPractising')}
                className="h-10 w-full rounded-[2px] border border-field-line bg-field px-3 text-base text-ink focus-ring disabled:opacity-60 sm:text-sm"
              >
                <option value="">{t('guitar.noGuitarItem')}</option>
                {guitarItems.map(({ item, label }) => (
                  <option key={item.id} value={String(item.id)}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="mt-3 block">
            <span className="mb-1.5 flex items-center gap-1.5 label-text uppercase tracking-label text-label">
              <LinkSimple size={12} /> {t('focus.link')}
            </span>
            <select
              value={linkValue}
              disabled={!idle}
              onChange={(event) => {
                const value = event.target.value
                if (value.startsWith('task:')) {
                  const id = Number(value.slice(5))
                  const task = tasks.find((item) => item.id === id)
                  setLink({ linkedTaskId: id, projectId: task?.projectId ?? null })
                } else if (value.startsWith('project:')) {
                  setLink({ linkedTaskId: null, projectId: Number(value.slice(8)) })
                } else {
                  setLink({ linkedTaskId: null, projectId: null })
                }
              }}
              className="h-10 w-full rounded-[2px] border border-field-line bg-field px-3 text-base text-ink focus-ring disabled:opacity-60 sm:text-sm"
            >
              <option value="">{t('focus.noLink')}</option>
              {tasks.length > 0 && (
                <optgroup label={t('focus.tasksGroup')}>
                  {tasks.map((task) => (
                    <option key={`task-${task.id}`} value={`task:${task.id}`}>
                      {task.title}
                    </option>
                  ))}
                </optgroup>
              )}
              {projects.length > 0 && (
                <optgroup label={t('focus.projectsGroup')}>
                  {projects.map((project) => (
                    <option key={`project-${project.id}`} value={`project:${project.id}`}>
                      {project.title}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2 px-4 py-4">
          {idle ? (
            <Button
              className={cn('col-span-2', isBreak && 'col-span-1')}
              onClick={() => start()}
              aria-label={isBreak ? t('focus.startBreakAria') : t('focus.startFocusAria')}
            >
              <Play size={16} weight="fill" /> {isBreak ? t('focus.startBreak') : t('focus.startFocus')}
            </Button>
          ) : state.status === 'running' ? (
            <Button onClick={pause} aria-label={t('focus.pauseAria')}>
              <Pause size={16} weight="fill" /> {t('focus.pause')}
            </Button>
          ) : (
            <Button onClick={resume} aria-label={t('focus.resumeAria')}>
              <Play size={16} weight="fill" /> {t('focus.resume')}
            </Button>
          )}

          {active && (
            <Button variant="ghost" onClick={reset} aria-label={t('focus.resetAria')}>
              <ArrowClockwise size={16} /> {t('focus.reset')}
            </Button>
          )}

          {isBreak && (
            <Button
              variant="ghost"
              onClick={skipBreak}
              aria-label={t('focus.skipBreakAria')}
              className={cn(!idle && 'col-span-2')}
            >
              <SkipForward size={16} /> {t('focus.skipBreak')}
            </Button>
          )}
        </div>

        <p className="border-t border-line px-4 py-3 label-text leading-relaxed text-muted">
          {isBreak
            ? t('focus.breakLength', {
                minutes: state.phase === 'long' ? settings.longBreakMinutes : settings.shortBreakMinutes
              })
            : t('focus.cycle', {
                focus: settings.focusMinutes,
                short: settings.shortBreakMinutes,
                every: settings.longBreakEvery
              })}
        </p>
      </Card>

      {isBreak && settings.refresh.showBreakSuggestions && (
        <BreakSuggestionCard seed={new Date().getDate() + (state.phase === 'long' ? 100 : 0)} />
      )}

      {isGuitar && onNavigate && (
        <button
          type="button"
          onClick={() => onNavigate('refresh', { category: 'metronome' })}
          className="flex min-h-[44px] w-full items-center gap-2 rounded-[2px] border border-line bg-surface px-4 py-3 text-left label-text text-ink transition-colors hover:border-accent/40 hover:text-accent-text focus-ring"
        >
          <SpeakerHigh size={16} className="text-accent-text" /> {t('refresh.openMetronome')}
        </button>
      )}

      {state.status === 'running' && !isBreak && (
        <Card>
          <div className="px-4 pt-4">
            <SectionLabel>{t('focus.parkSection')}</SectionLabel>
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              void parkThought()
            }}
            className="flex items-center gap-2 px-4 py-3"
          >
            <Input
              value={parkText}
              onChange={(event) => setParkText(event.target.value)}
              placeholder={t('focus.parkPlaceholder')}
              maxLength={200}
              className="h-11 min-w-0 flex-1"
            />
            <Button type="submit" disabled={!parkText.trim()}>
              {t('focus.parkAdd')}
            </Button>
          </form>
          {parked.length > 0 && (
            <p className="border-t border-line px-4 py-2 label-text text-muted">
              {t('focus.parkedCount', { count: parked.length })}
            </p>
          )}
        </Card>
      )}

      {completion && parked.length > 0 && (
        <Card>
          <div className="px-4 pt-4">
            <SectionLabel>{t('focus.parkedThoughts')}</SectionLabel>
          </div>
          <ul className="px-4 py-2">
            {parked.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center gap-2 border-t border-line/70 py-2 first:border-t-0">
                <span className="min-w-0 flex-1 truncate text-sm text-ink">{entry.title}</span>
                <button type="button" onClick={() => void handleParked(entry.id, 'later')} className="min-h-[44px] rounded-full border border-line px-2.5 label-text text-muted focus-ring">
                  {t('focus.parkLater')}
                </button>
                <button type="button" onClick={() => void handleParked(entry.id, 'today')} className="min-h-[44px] rounded-full border border-accent/50 px-2.5 label-text text-accent-text focus-ring">
                  {t('focus.parkToday')}
                </button>
                <button type="button" onClick={() => void handleParked(entry.id, 'project')} className="min-h-[44px] rounded-full border border-line px-2.5 label-text text-muted focus-ring">
                  {t('focus.parkProject')}
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* One job while the timer runs (batch 2): the sessions list steps
          aside until the timer stops; it returns on completion. */}
      {state.status !== 'running' && (
      <Card>
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <SectionLabel>{t('focus.todaySessions')}</SectionLabel>
          <span className="label-text tabular-nums text-muted">{formatMinutes(todayMinutes)}</span>
        </div>
        {todaySessions.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <p className="text-sm text-muted">{t('focus.empty')}</p>
            <p className="mt-0.5 label-text text-muted">{t('focus.emptyHint')}</p>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {todaySessions.map((session) => (
              <li key={session.id} className="flex items-center gap-3 px-4 py-3">
                <span
                  className={cn(
                    'grid h-7 w-7 shrink-0 place-items-center rounded-full border',
                    session.completed
                      ? 'border-accent/40 bg-accent-soft text-accent-text'
                      : 'border-line text-muted'
                  )}
                  aria-hidden="true"
                >
                  <CheckCircle size={14} weight={session.completed ? 'fill' : 'regular'} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-ink">{session.category}</p>
                  <p className="mt-0.5 label-text uppercase tracking-label text-label">
                    {timeOf(session.startedAt)}
                    <span className="mx-1.5 text-line">/</span>
                    {session.completed ? t('focus.complete') : t('focus.savedEarly')}
                  </p>
                </div>
                <span className="shrink-0 text-xs tabular-nums text-muted">
                  {session.durationMinutes} min
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      )}

      <ConfirmDialog
        open={savePrompt != null}
        onClose={() => void resolveSavePrompt(false)}
        onConfirm={() => void resolveSavePrompt(true)}
        title={t('focus.savePromptTitle', { minutes: savePrompt?.minutes ?? 0 })}
        body={t('focus.savePromptBody', { minutes: savePrompt?.minutes ?? 0 })}
        confirmLabel={t('common.save')}
        cancelLabel={t('focus.discard')}
      />
    </div>
  )
}

function GoalRing({ done, goal, label }: { done: number; goal: number; label: string }) {
  const SIZE = 64
  const STROKE = 6
  const RADIUS = (SIZE - STROKE) / 2
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS
  const progress = goal > 0 ? Math.min(1, done / goal) : 0
  return (
    <div className="flex items-center justify-center gap-3 px-4 pt-4">
      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role="img"
        aria-label={label}
        className="shrink-0"
      >
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="rgb(var(--line))"
          strokeWidth={STROKE}
        />
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="rgb(var(--accent))"
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          className="motion-safe:transition-[stroke-dashoffset] motion-safe:duration-fast"
        />
      </svg>
      <p className="label-text font-medium tabular-nums text-ink">{label}</p>
    </div>
  )
}
