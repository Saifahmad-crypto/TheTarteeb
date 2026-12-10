import { useEffect, useMemo, useRef } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowClockwise,
  CheckCircle,
  LinkSimple,
  Pause,
  Play,
  SkipForward,
  Timer
} from '@phosphor-icons/react'
import { db } from '../db/db'
import { useTimer } from '../hooks/useTimer'
import { isoToDateKey, timeOf, todayKey } from '../lib/dates'
import { formatMinutes } from '../lib/stats'
import { cn } from '../lib/cn'
import { Card, SectionLabel } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { TimerRing } from '../components/focus/TimerRing'
import { LocalNote } from './HomePage'

export function FocusPage({ presetCategory = null }: { presetCategory?: string | null }) {
  const appliedPreset = useRef<string | null>(null)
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

  return (
    <div className="space-y-4">
      {completion && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 rounded-[3px] border border-accent/35 bg-accent-soft px-4 py-3"
        >
          <CheckCircle size={20} weight="fill" className="shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium text-ink">
              {completion.type === 'focus' ? 'Session complete' : 'Break complete'}
            </p>
            <p className="mt-0.5 text-[11px] text-muted">
              {completion.type === 'focus'
                ? `${completion.minutes} min ${completion.category}. Ab break lo.`
                : 'Ab wapas focus ka waqt.'}
            </p>
          </div>
          <button
            type="button"
            onClick={dismissCompletion}
            className="shrink-0 text-[11px] uppercase tracking-[0.12em] text-accent transition-colors hover:text-accent-hover focus-ring"
          >
            Theek
          </button>
        </div>
      )}

      <Card className="rounded-[6px]">
        <div className="flex items-start justify-between gap-3 px-4 pt-4">
          <div>
            <SectionLabel>Pomodoro</SectionLabel>
            <h2 className="mt-2 font-display text-[21px] leading-tight">
              {isBreak ? 'Break lo, phir wapas.' : 'Ek waqt, ek kaam.'}
            </h2>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[2px] border border-line px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-muted">
            <Timer size={12} /> {formatMinutes(todayMinutes)} aaj
          </span>
        </div>

        <div className="px-4 pt-5">
          <TimerRing
            phase={state.phase}
            remainingMs={state.remainingMs}
            targetMs={state.targetMs}
            category={state.category}
          />
        </div>

        <div className="px-4 pt-5">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Focus category">
            {categories.map((category) => {
              const selected = state.category === category
              return (
                <button
                  key={category}
                  type="button"
                  disabled={!idle}
                  onClick={() => setCategory(category)}
                  aria-pressed={selected}
                  className={cn(
                    'h-8 rounded-[2px] border px-2.5 text-[12px] transition-colors focus-ring disabled:opacity-50',
                    selected
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line text-muted hover:border-accent/40 hover:text-ink'
                  )}
                >
                  {category}
                </button>
              )
            })}
          </div>

          <label className="mt-3 block">
            <span className="mb-1.5 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-muted">
              <LinkSimple size={12} /> Link (optional)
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
              className="h-10 w-full rounded-[2px] border border-field-line bg-field px-3 text-[16px] text-ink focus-ring disabled:opacity-60 sm:text-[14px]"
            >
              <option value="">Koi task ya project nahi</option>
              {tasks.length > 0 && (
                <optgroup label="Tasks">
                  {tasks.map((task) => (
                    <option key={`task-${task.id}`} value={`task:${task.id}`}>
                      {task.title}
                    </option>
                  ))}
                </optgroup>
              )}
              {projects.length > 0 && (
                <optgroup label="Projects">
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
              aria-label={isBreak ? 'Break shuru karo' : 'Focus shuru karo'}
            >
              <Play size={16} weight="fill" /> {isBreak ? 'Break shuru' : 'Start focus'}
            </Button>
          ) : state.status === 'running' ? (
            <Button onClick={pause} aria-label="Timer pause karo">
              <Pause size={16} weight="fill" /> Pause
            </Button>
          ) : (
            <Button onClick={resume} aria-label="Timer resume karo">
              <Play size={16} weight="fill" /> Resume
            </Button>
          )}

          {active && (
            <Button variant="ghost" onClick={reset} aria-label="Timer reset karo">
              <ArrowClockwise size={16} /> Reset
            </Button>
          )}

          {isBreak && (
            <Button
              variant="ghost"
              onClick={skipBreak}
              aria-label="Break skip karo"
              className={cn(!idle && 'col-span-2')}
            >
              <SkipForward size={16} /> Skip break
            </Button>
          )}
        </div>

        <p className="border-t border-line px-4 py-3 text-[11px] leading-relaxed text-muted">
          {isBreak
            ? `Break ${state.phase === 'long' ? settings.longBreakMinutes : settings.shortBreakMinutes} min ka hai.`
            : `${settings.focusMinutes} min focus · ${settings.shortBreakMinutes} min short break · long break har ${settings.longBreakEvery} sessions.`}
        </p>
      </Card>

      <Card>
        <div className="flex items-center justify-between gap-3 px-4 pt-4">
          <SectionLabel>Aaj ke sessions</SectionLabel>
          <span className="text-[11px] tabular-nums text-muted">{formatMinutes(todayMinutes)}</span>
        </div>
        {todaySessions.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <p className="text-sm text-muted">Aaj abhi koi focus session nahi.</p>
            <p className="mt-0.5 text-[11px] text-muted">Start focus dabao aur bas shuru.</p>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {todaySessions.map((session) => (
              <li key={session.id} className="flex items-center gap-3 px-4 py-3">
                <span
                  className={cn(
                    'grid h-7 w-7 shrink-0 place-items-center rounded-full border',
                    session.completed
                      ? 'border-accent/40 bg-accent-soft text-accent'
                      : 'border-line text-muted'
                  )}
                  aria-hidden="true"
                >
                  <CheckCircle size={14} weight={session.completed ? 'fill' : 'regular'} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] text-ink">{session.category}</p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-muted">
                    {timeOf(session.startedAt)}
                    <span className="mx-1.5 text-line">/</span>
                    {session.completed ? 'Complete' : 'Saved early'}
                  </p>
                </div>
                <span className="shrink-0 text-[12px] tabular-nums text-muted">
                  {session.durationMinutes} min
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <LocalNote />

      <ConfirmDialog
        open={savePrompt != null}
        onClose={() => void resolveSavePrompt(false)}
        onConfirm={() => void resolveSavePrompt(true)}
        title={`Save ${savePrompt?.minutes ?? 0} min?`}
        body={`Aapne ${savePrompt?.minutes ?? 0} min focus kiya. Isse aaj ke total me save karna hai?`}
        confirmLabel="Save"
        cancelLabel="Discard"
      />
    </div>
  )
}
