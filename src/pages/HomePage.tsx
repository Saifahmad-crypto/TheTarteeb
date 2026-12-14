import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { DownloadSimple, LockSimple, X } from '@phosphor-icons/react'
import { db } from '../db/db'
import { getMeta, setMeta } from '../db/actions'
import { parseWeeklyFocus } from '../lib/weeklyFocus'
import { startOfWeek } from '../lib/stats'
import { relativeBackupLabel, todayKey } from '../lib/dates'
import { useSettings } from '../hooks/useSettings'
import { isDemoMode } from '../lib/demo'
import type { Page } from '../types'
import { BrainDump } from '../components/home/BrainDump'
import { TodaysThree } from '../components/home/TodaysThree'
import { DeadlinesCard } from '../components/home/DeadlinesCard'
import { HabitsCard } from '../components/home/HabitsCard'
import { FocusShortcut } from '../components/home/FocusShortcut'
import { WeeklyFocusCard } from '../components/home/WeeklyFocusCard'
import { WeeklyReviewCard } from '../components/home/WeeklyReviewCard'
import { GuitarCard } from '../components/home/GuitarCard'
import { WeeklyFocusPicker } from '../components/home/WeeklyFocusPicker'
import { WeeklySummaryBanner } from '../components/home/WeeklySummaryBanner'
import { NamazAajCard } from '../features/namaz/NamazAajCard'
import { AajKiClassesCard } from '../features/academics/AajKiClassesCard'
import { RemindersBanner } from '../features/reminders/RemindersBanner'
import { DeskScene } from '../features/desk/DeskScene'
import { HomeQuickStrip } from '../components/home/HomeQuickStrip'
import { DeferredSection } from '../components/ui/DeferredSection'
import { ShareBackupButton } from '../components/backup/ShareBackupButton'
import { NextExamCard } from '../components/home/NextExamCard'
import { EveningReviewCard } from '../components/home/EveningReviewCard'
import { RamadanCard } from '../components/home/RamadanCard'
import { isModuleOn, type OptionalModuleId } from '../modules/registry'
import { TidyCard } from '../components/home/TidyCard'

const TWO_WEEKS = 14 * 24 * 60 * 60 * 1000
const DISMISS_FOR = 3 * 24 * 60 * 60 * 1000

function BackupBanner({ onNavigate }: { onNavigate: Navigate }) {
  const { t } = useTranslation()
  const lastBackup = useLiveQuery(() => getMeta('lastBackupAt'), [])
  const firstUse = useLiveQuery(() => getMeta('firstUseAt'), [])
  const dismissedAt = useLiveQuery(() => getMeta('backupBannerDismissedAt'), [])
  const itemCount = useLiveQuery(() => db.items.count(), [])
  const since = lastBackup ?? firstUse
  const due = (itemCount ?? 0) > 0 && !!since && Date.now() - new Date(since).getTime() > TWO_WEEKS
  const dismissed =
    !!dismissedAt && Date.now() - new Date(dismissedAt).getTime() < DISMISS_FOR
  if (!due || dismissed || isDemoMode()) return null

  return (
    <div className="rounded-xs border border-accent/35 bg-accent/[0.06] px-3.5 py-3">
      <div className="flex items-start gap-3">
        <DownloadSimple size={18} className="mt-0.5 shrink-0 text-accent-text" />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-ink">{t('home.backupBanner.title')}</p>
          <p className="mt-0.5 label-text text-muted">
            {t('home.backupBanner.body', { label: relativeBackupLabel(lastBackup ?? null) })}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('backup')}
            className="mt-1 label-text font-medium text-accent-text underline-offset-4 hover:underline focus-ring"
          >
            {t('home.backupBanner.open')}
          </button>
        </div>
        <button
          type="button"
          aria-label={t('home.backupBanner.dismiss')}
          onClick={() => void setMeta('backupBannerDismissedAt', new Date().toISOString())}
          className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
        >
          <X size={16} />
        </button>
      </div>
      <ShareBackupButton showStatus={false} className="mt-2" />
    </div>
  )
}

export function LocalNote() {
  const { t } = useTranslation()
  return (
    <div className="flex items-start gap-2.5 border-t border-line pt-4">
      <LockSimple size={14} className="mt-0.5 shrink-0 text-success" />
      <p className="label-text leading-relaxed text-muted">{t('home.localNote')}</p>
    </div>
  )
}

type Navigate = (page: Page, options?: { category?: string; edit?: number; section?: string }) => void

export function HomePage({
  onNavigate,
  shareHighlight = null
}: {
  onNavigate: Navigate
  shareHighlight?: { id: number; title: string } | null
}) {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const on = (id: OptionalModuleId) => isModuleOn(settings.modules, id)
  const weekStart = startOfWeek(todayKey(), settings.weekStartsOn)
  const focusRaw = useLiveQuery(() => getMeta('weeklyFocus'), [])
  const skippedWeek = useLiveQuery(() => getMeta('weeklyFocusSkipped'), [])
  const [pickerOpen, setPickerOpen] = useState(false)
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

  const deskView = settings.deskView

  function openToday() {
    const target = document.getElementById('todays-three')
    if (!target) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' })
  }

  return (
    <>
      {deskView ? (
        <div className="space-y-4">
          <BrainDump highlight={shareHighlight} />
          <TidyCard onNavigate={onNavigate} />
          <RemindersBanner />
          {on('academics') && <NextExamCard onNavigate={onNavigate} />}
          {on('reviews') && <EveningReviewCard onNavigate={onNavigate} />}
          {on('ramadan') && <RamadanCard onNavigate={onNavigate} />}

          <HomeQuickStrip onNavigate={onNavigate} onOpenToday={openToday} />

          <DeskScene
            onNavigate={onNavigate}
            labelsVisible={settings.showDeskLabels}
            onToggleLabels={() => void updateSettings({ showDeskLabels: !settings.showDeskLabels })}
          />

          <div id="todays-three">
            <TodaysThree onNavigate={onNavigate} />
          </div>
          {on('academics') && <AajKiClassesCard onNavigate={onNavigate} />}
          <DeferredSection minHeight={300} label={t('home.deferred.deadlinesHabits')}>
            <div className="grid gap-4 sm:grid-cols-2">
              <DeadlinesCard onNavigate={onNavigate} />
              <HabitsCard onOpenHabit={(id) => onNavigate('habit', { edit: id })} />
            </div>
          </DeferredSection>
          <DeferredSection minHeight={150} label={t('home.deferred.namaz')}>
            {on('namaz') && <NamazAajCard onNavigate={onNavigate} />}
          </DeferredSection>

          <DeferredSection minHeight={220} label={t('home.deferred.weekFocus')}>
            <div className="grid gap-4 sm:grid-cols-2">
              <WeeklyFocusCard onNavigate={onNavigate} onPick={() => setPickerOpen(true)} />
              {on('reviews') && <WeeklyReviewCard onNavigate={onNavigate} />}
              {on('guitar') && <GuitarCard onNavigate={onNavigate} />}
              <FocusShortcut onNavigate={onNavigate} />
            </div>
          </DeferredSection>
          <DeferredSection minHeight={110}>
            <WeeklySummaryBanner onNavigate={onNavigate} />
          </DeferredSection>
          <DeferredSection minHeight={90}>
            <BackupBanner onNavigate={onNavigate} />
          </DeferredSection>
        </div>
      ) : (
        <div className="space-y-4">
          <TidyCard onNavigate={onNavigate} />
          <WeeklyFocusCard onNavigate={onNavigate} onPick={() => setPickerOpen(true)} />
          {on('reviews') && <WeeklyReviewCard onNavigate={onNavigate} />}
          {on('guitar') && <GuitarCard onNavigate={onNavigate} />}
          <WeeklySummaryBanner onNavigate={onNavigate} />
          <RemindersBanner />
          {on('academics') && <NextExamCard onNavigate={onNavigate} />}
          {on('reviews') && <EveningReviewCard onNavigate={onNavigate} />}
          {on('ramadan') && <RamadanCard onNavigate={onNavigate} />}
          <BackupBanner onNavigate={onNavigate} />
          <FocusShortcut onNavigate={onNavigate} />
          <DeferredSection minHeight={150} label={t('home.deferred.namaz')}>
            {on('namaz') && <NamazAajCard onNavigate={onNavigate} />}
          </DeferredSection>
          <BrainDump highlight={shareHighlight} />
          <div id="todays-three">
            <TodaysThree onNavigate={onNavigate} />
          </div>
          {on('academics') && <AajKiClassesCard onNavigate={onNavigate} />}
          <DeferredSection minHeight={320} label={t('home.deferred.deadlinesHabits')}>
            <div className="grid gap-4 sm:grid-cols-2">
              <DeadlinesCard onNavigate={onNavigate} />
              <HabitsCard onOpenHabit={(id) => onNavigate('habit', { edit: id })} />
            </div>
          </DeferredSection>
        </div>
      )}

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
