import { useTranslation } from 'react-i18next'
import { Button } from './Button'

export type EmptyStateKind =
  | 'later'
  | 'deadlines'
  | 'projects'
  | 'learn'
  | 'done'
  | 'syllabus'
  | 'exams'
  | 'money'
  | 'insights'
  | 'consistency'
  | 'accounts'
  | 'timeline'
  | 'ramadanHistory'
  | 'notes'
  | 'vault'

const ART: Record<EmptyStateKind, string> = {
  later: 'M6 14h36M10 22h28M14 30h20',
  deadlines: 'M10 10h28v26H10zM10 17h28M18 6v6M30 6v6M15 25h6M24 25h6',
  projects: 'M8 15h13l3 4h16v18H8zM8 15v-3h9l3 3',
  learn: 'M12 12c4-2 8-2 12 0v22c-4-2-8-2-12 0zM24 12c4-2 8-2 12 0v22c-4-2-8-2-12 0z',
  done: 'M24 8a16 16 0 110 32 16 16 0 010-32zM17 25l5 5 9-11',
  syllabus: 'M13 15h24M13 24h24M13 33h16M8 15h.01M8 24h.01M8 33h.01',
  exams: 'M24 8a16 16 0 110 32 16 16 0 010-32zM24 16v9l7 4',
  money: 'M9 16h30v19H9zM9 20h30M14 27h6M33 27h.01',
  insights: 'M9 36L18 24l7 7 11-15M9 38h31',
  consistency: 'M11 15h7v7h-7zM22 15h7v7h-7zM33 15h7v7h-7zM11 26h7v7h-7zM22 26h7v7h-7zM33 26h7v7h-7z',
  accounts: 'M9 15h30v20H9zM15 21h8M15 27h14M32 27h.01',
  timeline: 'M8 36h32M14 36v-12M24 36V16M34 36v-18M12 12h24',
  ramadanHistory: 'M30 10a13 13 0 106 24A16 16 0 0130 10zM35 12l.8 2.2L38 15l-2.2.8L35 18l-.8-2.2L32 15l2.2-.8z',
  notes: 'M12 8h24v32H12zM17 16h14M17 23h14M17 30h9',
  vault: 'M10 14h28v22H10zM10 20h28M17 27h6M33 27h.01'
}

interface EmptyStateProps {
  kind: EmptyStateKind
  onAction?: () => void
}

/** Small line-art empty state: calm copy + one action (Phase 16a). */
export function EmptyState({ kind, onAction }: EmptyStateProps) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col items-center px-4 py-6 text-center">
      <svg viewBox="0 0 48 48" className="h-12 w-12 text-muted" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={ART[kind]} />
      </svg>
      <p className="mt-3 text-sm font-medium text-ink">{t(`emptyStates.${kind}.title`)}</p>
      <p className="mt-1 max-w-[280px] label-text leading-relaxed text-muted">{t(`emptyStates.${kind}.body`)}</p>
      {onAction && (
        <Button className="mt-3 min-h-[44px]" onClick={onAction}>
          {t(`emptyStates.${kind}.action`)}
        </Button>
      )}
    </div>
  )
}
