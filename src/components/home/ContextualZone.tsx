import { Suspense, lazy, type ReactNode } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { EyeSlash } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { getEveningReviewTime, getMeta } from '../../db/actions'
import { useSettings } from '../../hooks/useSettings'
import { todayKey, addDays } from '../../lib/dates'
import { reviewCardVisible } from '../../lib/weeklyReview'
import { useRamadan } from '../../features/ramadan/useRamadan'
import { isDemoMode } from '../../lib/demo'
import { pickContextualCards, type ContextualCardId } from '../../lib/homeContextual'
import { isModuleOn } from '../../modules/registry'
// Lazy so Home's initial bundle stays lean (bundle audit, 6–12 fix 12).
const EveningReviewCard = lazy(() =>
  import('./EveningReviewCard').then((m) => ({ default: m.EveningReviewCard }))
)
const WeeklyReviewCard = lazy(() =>
  import('./WeeklyReviewCard').then((m) => ({ default: m.WeeklyReviewCard }))
)
const NextExamCard = lazy(() =>
  import('./NextExamCard').then((m) => ({ default: m.NextExamCard }))
)
const RamadanCard = lazy(() => import('./RamadanCard').then((m) => ({ default: m.RamadanCard })))
const GuitarCard = lazy(() => import('./GuitarCard').then((m) => ({ default: m.GuitarCard })))
const TidyCard = lazy(() => import('./TidyCard').then((m) => ({ default: m.TidyCard })))
import type { Page } from '../../types'

type Navigate = (page: Page, options?: { category?: string; section?: string; edit?: number }) => void

function ContextualWrapper({
  id,
  onHide,
  children
}: {
  id: ContextualCardId
  onHide: (id: ContextualCardId) => void
  children: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <div>
      {children}
      <button
        type="button"
        onClick={() => onHide(id)}
        className="focus-ring mt-1 inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-2 label-text font-medium text-muted transition-colors hover:text-ink"
        data-contextual-hide={id}
      >
        <EyeSlash size={13} aria-hidden="true" />
        {t('home.contextual.hideToday')}
      </button>
    </div>
  )
}

/**
 * Contextual zone (Phase 18b): at most two cards at a time, chosen by the
 * pure priority selector in lib/homeContextual. Each card can be hidden
 * for today (stored by date in settings.homeLayout).
 */
export function ContextualZone({ onNavigate }: { onNavigate: Navigate }) {
  const { settings, updateSettings } = useSettings()
  const today = todayKey()
  const { active: ramadanActive } = useRamadan()

  const eveningReviewTime = useLiveQuery(() => getEveningReviewTime(), [])
  const eveningRow = useLiveQuery(
    () => db.eveningReviews.where('date').equals(today).first(),
    [today]
  )
  const eveningSnoozedAt = useLiveQuery(() => getMeta('eveningReviewSnoozedAt'), [])

  const eveningDue = ((): boolean => {
    if (!isModuleOn(settings.modules, 'reviews')) return false
    if (eveningRow?.done) return false
    if (eveningSnoozedAt && new Date(eveningSnoozedAt).toISOString().slice(0, 10) === today) return false
    const [hour, minute] = (eveningReviewTime ?? '21:00').split(':').map(Number)
    const due = new Date()
    due.setHours(hour ?? 21, minute ?? 0, 0, 0)
    return new Date() >= due
  })()

  const weeklyCompleted = useLiveQuery(
    async () => {
      const rows = await db.weeklyReviews.toArray()
      return new Set(rows.filter((r) => r.completedAt !== null).map((r) => r.weekStart))
    },
    []
  )
  const weeklyVisible =
    isModuleOn(settings.modules, 'reviews') &&
    weeklyCompleted != null &&
    reviewCardVisible(new Date(), settings.weeklyReview, settings.weekStartsOn, weeklyCompleted)

  const examSoon = useLiveQuery(async () => {
    if (!isModuleOn(settings.modules, 'academics')) return false
    const until = addDays(today, 30)
    const rows = await db.exams.where('date').between(today, until, true, true).toArray()
    return rows.length > 0
  }, [today]) ?? false

  const guitarStep = useLiveQuery(async () => {
    if (!isModuleOn(settings.modules, 'guitar')) return false
    const courses = await db.guitarCourses.toArray()
    for (const course of courses.filter((c) => !c.archived)) {
      if (course.currentItemId != null) {
        const item = await db.guitarItems.get(course.currentItemId)
        if (item) return true
      }
    }
    return false
  }, []) ?? false

  const tidyVisible =
    !isDemoMode() &&
    settings.onboardingDone &&
    !settings.modules.onboardingChoiceDone &&
    !settings.modules.tidyCardSeen

  // Quiet mode: no contextual nudges at all (only the essentials stay).
  const picked = settings.quietMode
    ? []
    : pickContextualCards({
    eveningDue,
    weeklyVisible,
    examSoon,
    ramadanActive: isModuleOn(settings.modules, 'ramadan') && ramadanActive,
    guitarStep,
    tidyVisible,
    hideContextualUntil: settings.homeLayout.hideContextualUntil,
    today
  })

  if (picked.length === 0) return null

  function hideForToday(id: ContextualCardId) {
    void updateSettings({
      homeLayout: {
        ...settings.homeLayout,
        hideContextualUntil: {
          ...settings.homeLayout.hideContextualUntil,
          [id]: today
        }
      }
    })
  }

  const renderers: Record<ContextualCardId, () => ReactNode> = {
    eveningReview: () => <EveningReviewCard onNavigate={onNavigate} />,
    weeklyReview: () => <WeeklyReviewCard onNavigate={onNavigate} />,
    exam: () => <NextExamCard onNavigate={onNavigate} />,
    ramadan: () => <RamadanCard onNavigate={onNavigate} />,
    guitar: () => <GuitarCard onNavigate={onNavigate} />,
    tidy: () => <TidyCard onNavigate={onNavigate} />
  }

  return (
    <div className="space-y-5">
      {picked.map((id) => (
        <ContextualWrapper key={id} id={id} onHide={hideForToday}>
          <Suspense fallback={null}>{renderers[id]()}</Suspense>
        </ContextualWrapper>
      ))}
    </div>
  )
}
