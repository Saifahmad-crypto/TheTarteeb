import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { CheckCircle, GearSix, LockSimple, X } from '@phosphor-icons/react'
import { db } from '../db/db'
import { getMeta, setMeta } from '../db/actions'
import { isDemoMode } from '../lib/demo'
import { parseWeeklyFocus } from '../lib/weeklyFocus'
import { startOfWeek } from '../lib/stats'
import { addDays, isoToDateKey, todayKey } from '../lib/dates'
import { formatMinutes } from '../lib/stats'
import { useSettings } from '../hooks/useSettings'
import type { HomeCardId, Page } from '../types'
import { BrainDump } from '../components/home/BrainDump'
import { TodaysThree } from '../components/home/TodaysThree'
import { TaskHeatmap } from '../components/home/TaskHeatmap'
import { DeadlinesCard } from '../components/home/DeadlinesCard'
import { HabitsCard } from '../components/home/HabitsCard'
import { FocusShortcut } from '../components/home/FocusShortcut'
import { WeeklyFocusCard } from '../components/home/WeeklyFocusCard'
import { WeeklyFocusPicker } from '../components/home/WeeklyFocusPicker'
import { WeeklySummaryBanner } from '../components/home/WeeklySummaryBanner'
import { NamazAajCard } from '../features/namaz/NamazAajCard'
import { AajKiClassesCard } from '../features/academics/AajKiClassesCard'
import { RemindersBanner } from '../features/reminders/RemindersBanner'
import { DeskScene } from '../features/desk/DeskScene'
import { NowStrip } from '../components/home/NowStrip'
import { ContextualZone } from '../components/home/ContextualZone'
import { HomeBannerSlot } from '../components/home/HomeBannerSlot'
import { HomeLayoutEditor } from '../components/home/HomeLayoutEditor'
import { TaskSummaryGrid } from '../components/home/TaskSummaryGrid'
import { DeferredSection } from '../components/ui/DeferredSection'
import { isModuleOn } from '../modules/registry'

export function LocalNote() {
  const { t } = useTranslation()
  return (
    <div className="flex items-start gap-2.5 border-t border-line pt-4">
      <LockSimple size={14} className="mt-0.5 shrink-0 text-success" aria-hidden="true" />
      <p className="label-text leading-relaxed text-muted">{t('home.localNote')}</p>
    </div>
  )
}

type Navigate = (page: Page, options?: { category?: string; edit?: number; section?: string }) => void

/** Time-of-day greeting (review fix 3). Calm, one line, no noise. */
function GreetingLine() {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const hour = new Date().getHours()
  const greetingKey =
    hour < 5
      ? 'home.greeting.night'
      : hour < 12
        ? 'home.greeting.morning'
        : hour < 17
          ? 'home.greeting.afternoon'
          : hour < 21
            ? 'home.greeting.evening'
            : 'home.greeting.night'
  const base = t(greetingKey).replace(/\.\s*$/, '')
  const name = settings.displayName.trim()
  return (
    <p className="px-1 font-display text-[1.125rem] leading-tight">
      {name ? `${base}, ${name}.` : `${base}.`}
    </p>
  )
}

/** One suggestion at a time: the most pressing thing, with a way there. */
function SuggestionCard({ onNavigate }: { onNavigate: Navigate }) {
  const { t } = useTranslation()
  const today = todayKey()
  const suggestion = useLiveQuery(async () => {
    const items = await db.items.toArray()
    const overdue = items.filter((item) => !item.done && item.dueDate && item.dueDate < today).length
    if (overdue > 0) return { id: 'overdue', count: overdue, page: 'later' as Page }
    const exams = await db.exams
      .where('date')
      .between(today, addDays(today, 7), true, true)
      .count()
    if (exams > 0) return { id: 'exam', count: exams, page: 'academics' as Page }
    return null
  }, [today])
  if (!suggestion) return null
  return (
    <div className="flex items-center gap-3 rounded-lg border border-line/60 bg-surface px-4 py-2">
      <p className="min-w-0 flex-1 label-text text-muted">
        {t(`home.suggest.${suggestion.id}`, { count: suggestion.count })}
      </p>
      <button
        type="button"
        onClick={() => onNavigate(suggestion.page)}
        className="focus-ring inline-flex min-h-[44px] shrink-0 items-center label-text font-medium text-accent-text"
      >
        {t('home.suggest.go')}
      </button>
    </div>
  )
}

/** One calm line: what's left today and what was focused. */
function TodayLine() {
  const { t } = useTranslation()
  const today = todayKey()
  const data = useLiveQuery(async () => {
    const tasks = (await db.items.where('scheduledFor').equals(today).toArray()).filter(
      (item) => !item.done
    ).length
    const rows = await db.sessions.where('type').equals('focus').toArray()
    const minutes = rows
      .filter((session) => isoToDateKey(session.startedAt) === today)
      .reduce((sum, session) => sum + session.durationMinutes, 0)
    return { tasks, minutes }
  }, [today])
  if (!data || (data.tasks === 0 && data.minutes === 0)) return null
  return (
    <p className="px-1 label-text text-muted">
      {t('home.todayLine', { tasks: data.tasks, minutes: formatMinutes(data.minutes) })}
    </p>
  )
}

/**
 * First-run guidance (6–12 fix 8): shown only while Home is still empty,
 * so a brand-new (e.g. Minimal) user sees one clear first step instead of
 * an empty screen. Dismissing stores the date in meta.
 */
function StartGuidanceCard({ onNavigate }: { onNavigate: Navigate }) {
  const { t } = useTranslation()
  const { settings } = useSettings()
  const itemCount = useLiveQuery(() => db.items.count(), [])
  const projectCount = useLiveQuery(async () => {
    const rows = await db.items.where('kind').equals('project').toArray()
    return rows.filter((item) => !item.done).length
  }, [])
  const todayCount = useLiveQuery(
    async () =>
      (await db.items.where('scheduledFor').equals(todayKey()).toArray()).filter((i) => !i.done).length,
    []
  )
  const focusDoneCount = useLiveQuery(
    async () =>
      (await db.sessions.where('type').equals('focus').toArray()).filter((s) => s.completed).length,
    []
  )
  const dismissedAt = useLiveQuery(() => getMeta('homeGuidanceDismissedAt'), [])
  if (!settings.onboardingDone || isDemoMode()) return null
  if (dismissedAt) return null

  const steps = [
    { done: (itemCount ?? 0) > 0, label: t('home.checklist.stepTask') },
    { done: (todayCount ?? 0) > 0, label: t('home.checklist.stepToday') },
    { done: (focusDoneCount ?? 0) > 0, label: t('home.checklist.stepFocus') }
  ]
  if (steps.every((s) => s.done)) return null

  if ((itemCount ?? 0) > 0) {
    return (
      <div className="rounded-lg border border-line/60 bg-surface px-4 py-4" role="status">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[1.125rem] leading-tight">{t('home.checklist.title')}</h2>
            <ul className="mt-2 space-y-1.5">
              {steps.map((step) => (
                <li key={step.label} className="flex min-h-[44px] items-center gap-2">
                  {step.done ? (
                    <CheckCircle size={17} weight="fill" className="shrink-0 text-success" aria-hidden="true" />
                  ) : (
                    <span className="grid h-[17px] w-[17px] shrink-0 place-items-center rounded-full border border-line" aria-hidden="true" />
                  )}
                  <span className={step.done ? 'text-sm text-muted line-through' : 'text-sm text-ink'}>
                    {step.label}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <button
            type="button"
            aria-label={t('modules.tidy.dismiss')}
            onClick={() => void setMeta('homeGuidanceDismissedAt', new Date().toISOString())}
            className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    )
  }

  if ((projectCount ?? 1) > 0) return null

  return (
    <div className="rounded-lg border border-line/60 bg-surface px-4 py-4" role="status">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[1.125rem] leading-tight">{t('home.guidance.title')}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">{t('home.guidance.body')}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                window.scrollTo({ top: 0 })
                const input = document.querySelector('main form input')
                if (input instanceof HTMLElement) input.focus()
              }}
              className="focus-ring inline-flex min-h-[44px] items-center rounded-full border border-accent/40 bg-accent/10 px-3.5 text-sm font-medium text-accent-text transition-colors hover:bg-accent/15"
            >
              {t('home.guidance.task')}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="focus-ring inline-flex min-h-[44px] items-center rounded-full border border-line px-3.5 text-sm font-medium text-ink transition-colors hover:border-accent/40"
            >
              {t('home.guidance.project')}
            </button>
          </div>
        </div>
        <button
          type="button"
          aria-label={t('modules.tidy.dismiss')}
          onClick={() => void setMeta('homeGuidanceDismissedAt', new Date().toISOString())}
          className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  )
}

/**
 * Home (Phase 18b order): one banner → brain dump → smaller desk →
 * Now strip → base cards (customisable) → contextual zone (max two) →
 * week focus. Module visibility always goes through the registry.
 */
export function HomePage({
  onNavigate,
  shareHighlight = null
}: {
  onNavigate: Navigate
  shareHighlight?: { id: number; title: string } | null
}) {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const weekStart = startOfWeek(todayKey(), settings.weekStartsOn)
  const focusRaw = useLiveQuery(() => getMeta('weeklyFocus'), [])
  const skippedWeek = useLiveQuery(() => getMeta('weeklyFocusSkipped'), [])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [showMore, setShowMore] = useState(false)
  const [customizing, setCustomizing] = useState(false)
  const pickerDismissedRef = useRef(false)

  // Every Monday (first open of the week) ask which project gets this week.
  useEffect(() => {
    if (focusRaw === undefined || skippedWeek === undefined) return
    if (pickerDismissedRef.current) return
    if (new Date().getDay() !== 1) return
    if (parseWeeklyFocus(focusRaw)?.weekStart === weekStart) return
    if (skippedWeek === weekStart) return
    setPickerOpen(true)
  }, [focusRaw, skippedWeek, weekStart])

  const layout = settings.homeLayout
  const visibleBase = layout.order.filter((id) => !layout.hidden.includes(id))



  function renderBaseCard(id: HomeCardId) {
    switch (id) {
      case 'todaysThree':
        return (
          <div id="todays-three" key={id}>
            <TodaysThree onNavigate={onNavigate} />
            <TaskHeatmap />
          </div>
        )
      case 'deadlines':
        return (
          <DeferredSection key={id} minHeight={160} label={t('later.deadlines')}>
            <DeadlinesCard onNavigate={onNavigate} />
          </DeferredSection>
        )
      case 'habits':
        return (
          <DeferredSection key={id} minHeight={160} label={t('home.deferred.deadlinesHabits')}>
            <HabitsCard onOpenHabit={(habitId) => onNavigate('habit', { edit: habitId })} />
          </DeferredSection>
        )
      case 'namaz':
        if (!isModuleOn(settings.modules, 'namaz')) return null
        return (
          <DeferredSection key={id} minHeight={150} label={t('home.deferred.namaz')}>
            <NamazAajCard onNavigate={onNavigate} />
          </DeferredSection>
        )
    }
  }

  return (
    <>
      {/* home-calm softens card edges on Home only (extras 5). */}
      <div className="home-calm space-y-5">
        <HomeBannerSlot onNavigate={onNavigate} />
        <GreetingLine />
        <TodayLine />
        <TaskSummaryGrid onNavigate={onNavigate} />
        <BrainDump highlight={shareHighlight} />
        <StartGuidanceCard onNavigate={onNavigate} />

        {/* What's-now first: Now strip above the desk (extras 1). */}
        <NowStrip onNavigate={onNavigate} />
        <SuggestionCard onNavigate={onNavigate} />
        <RemindersBanner />

        {visibleBase.filter((id) => id === 'todaysThree').map((id) => renderBaseCard(id))}

        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            className="inline-flex min-h-[40px] items-center rounded-full border border-line bg-surface px-4 py-1.5 text-xs font-medium text-muted transition hover:text-ink"
          >
            {showMore ? 'Show less' : 'Show more (Habits, Desk & Weekly)'}
          </button>
        </div>

        {showMore && (
          <>
            {visibleBase.filter((id) => id !== 'todaysThree').map((id) => renderBaseCard(id))}

            {isModuleOn(settings.modules, 'academics') && (
              <AajKiClassesCard onNavigate={onNavigate} />
            )}
            {/* The desk moved below the day's work: seen, but not first. */}
            {settings.deskView && (
              <DeskScene
                onNavigate={onNavigate}
                labelsVisible={settings.showDeskLabels}
                onToggleLabels={() => void updateSettings({ showDeskLabels: !settings.showDeskLabels })}
              />
            )}

            {/* Contextual zone stays in the evening: it carries time-sensitive
                prompts (e.g. the Sunday weekly-review nudge, max two items). */}
            <ContextualZone onNavigate={onNavigate} />

            <DeferredSection minHeight={180} label={t('home.deferred.weekFocus')}>
              <div className="grid gap-4 sm:grid-cols-2">
                <WeeklyFocusCard onNavigate={onNavigate} onPick={() => setPickerOpen(true)} />
                <FocusShortcut onNavigate={onNavigate} />
              </div>
            </DeferredSection>
            <DeferredSection minHeight={110}>
              <WeeklySummaryBanner onNavigate={onNavigate} />
            </DeferredSection>
          </>
        )}

        <div>
          <button
            type="button"
            aria-expanded={customizing}
            onClick={() => setCustomizing((value) => !value)}
            className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line px-3 label-text font-medium text-muted transition-colors hover:border-accent/40 hover:text-accent-text"
          >
            <GearSix size={14} aria-hidden="true" />
            {t('home.customize.open')}
          </button>
          {customizing && (
            <div className="mt-3 rounded-lg border border-line/60 bg-surface px-4 py-4">
              <h2 className="font-display text-[1.125rem] leading-tight">{t('home.customize.title')}</h2>
              <div className="mt-3">
                <HomeLayoutEditor />
              </div>
            </div>
          )}
        </div>
      </div>

      <WeeklyFocusPicker
        open={pickerOpen}
        weekStart={weekStart}
        onClose={() => {
          pickerDismissedRef.current = true
          setPickerOpen(false)
        }}
      />
    </>
  )
}
