/**
 * Pure Home selection helpers (Phase 18b). Kept free of React and clocks
 * passed in by callers so priority rules are unit-testable.
 */

export type ContextualCardId =
  | 'eveningReview'
  | 'weeklyReview'
  | 'exam'
  | 'ramadan'
  | 'guitar'
  | 'tidy'

export interface ContextualInput {
  eveningDue: boolean
  weeklyVisible: boolean
  examSoon: boolean
  ramadanActive: boolean
  guitarStep: boolean
  tidyVisible: boolean
  /** cardId -> YYYY-MM-DD the card stays hidden until (inclusive). */
  hideContextualUntil: Record<string, string>
  today: string
}

const PRIORITY: ContextualCardId[] = [
  'eveningReview',
  'weeklyReview',
  'exam',
  'ramadan',
  'guitar',
  'tidy'
]

/** At most two contextual cards, in priority order, minus today's hides. */
export function pickContextualCards(input: ContextualInput, limit = 2): ContextualCardId[] {
  const flags: Record<ContextualCardId, boolean> = {
    eveningReview: input.eveningDue,
    weeklyReview: input.weeklyVisible,
    exam: input.examSoon,
    ramadan: input.ramadanActive,
    guitar: input.guitarStep,
    tidy: input.tidyVisible
  }
  return PRIORITY.filter((id) => {
    if (!flags[id]) return false
    const hiddenUntil = input.hideContextualUntil[id]
    return !(hiddenUntil && hiddenUntil >= input.today)
  }).slice(0, Math.max(0, limit))
}

export type BannerId = 'dbError' | 'backup' | 'update' | 'tip'

export interface BannerInput {
  dbError: boolean
  backupDue: boolean
  updateAvailable: boolean
  tipVisible: boolean
  demo: boolean
}

/** At most one Home banner at a time. Demo suppresses all (its own banner rules). */
export function pickBanner(input: BannerInput): BannerId | null {
  if (input.demo) return null
  if (input.dbError) return 'dbError'
  if (input.backupDue) return 'backup'
  if (input.updateAvailable) return 'update'
  if (input.tipVisible) return 'tip'
  return null
}
