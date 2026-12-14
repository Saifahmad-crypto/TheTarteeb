import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { GearSix, LockSimple } from '@phosphor-icons/react'
import { getMeta } from '../db/actions'
import { parseWeeklyFocus } from '../lib/weeklyFocus'
import { startOfWeek } from '../lib/stats'
import { todayKey } from '../lib/dates'
import { useSettings } from '../hooks/useSettings'
import type { HomeCardId, Page } from '../types'
import { BrainDump } from '../components/home/BrainDump'
import { TodaysThree } from '../components/home/TodaysThree'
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
      <div className="space-y-4">
        <HomeBannerSlot onNavigate={onNavigate} />
        <BrainDump highlight={shareHighlight} />

        {settings.deskView && (
          <DeskScene
            onNavigate={onNavigate}
            labelsVisible={settings.showDeskLabels}
            onToggleLabels={() => void updateSettings({ showDeskLabels: !settings.showDeskLabels })}
          />
        )}

        <NowStrip onNavigate={onNavigate} />
        <RemindersBanner />

        {visibleBase.map((id) => renderBaseCard(id))}

        {isModuleOn(settings.modules, 'academics') && (
          <AajKiClassesCard onNavigate={onNavigate} />
        )}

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
            <div className="mt-3 rounded-[4px] border border-line bg-surface px-4 py-4">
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
