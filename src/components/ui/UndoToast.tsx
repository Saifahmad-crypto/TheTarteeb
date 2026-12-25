import { useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowCounterClockwise, X } from '@phosphor-icons/react'
import { getUndoTop, subscribeUndo, undoLast } from '../../lib/undoService'

export function UndoToast() {
  const { t } = useTranslation()
  const top = useSyncExternalStore(subscribeUndo, getUndoTop, () => null)

  if (!top) return null

  return (
    <div
      className="fixed inset-x-4 bottom-24 z-[56] mx-auto flex max-w-md items-center gap-3 rounded-sm border border-line/40 bg-surface/80 backdrop-blur-md px-4 py-3 shadow-soft"
      role="status"
      aria-live="polite"
    >
      <p className="min-w-0 flex-1 truncate label-text text-ink">{top.label}</p>
      <button
        type="button"
        onClick={() => void undoLast()}
        className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-full border border-accent/50 px-3 label-text font-semibold uppercase tracking-label text-accent-text focus-ring"
      >
        <ArrowCounterClockwise size={13} /> {t('undo.undo')}
      </button>
      <button
        type="button"
        onClick={() => void undoLast()}
        aria-label={t('common.close')}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:text-ink focus-ring"
      >
        <X size={14} />
      </button>
    </div>
  )
}
