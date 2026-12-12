import { useTranslation } from 'react-i18next'
import { CheckCircle, WarningCircle, X } from '@phosphor-icons/react'
import type { ShareToast as ShareToastState } from './useShareTarget'

interface ShareToastProps {
  toast: ShareToastState
  onDismiss: () => void
  onUndo: () => void
}

export function ShareToast({ toast, onDismiss, onUndo }: ShareToastProps) {
  const { t } = useTranslation()
  const added = toast.kind === 'added'
  const Icon = added ? CheckCircle : WarningCircle
  const message = added
    ? t('share.added')
    : toast.kind === 'empty'
      ? t('share.empty')
      : t('share.failed')

  return (
    <div
      className="ui-chrome fixed bottom-[calc(env(safe-area-inset-bottom)+130px)] left-1/2 z-[55] w-[calc(100%-2rem)] max-w-md -translate-x-1/2"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start gap-3 rounded-[3px] border border-accent/35 bg-surface px-4 py-3 shadow-paper">
        <Icon size={17} className={added ? 'mt-0.5 shrink-0 text-success' : 'mt-0.5 shrink-0 text-accent-text'} />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-ink">{message}</p>
          {added && (
            <button
              type="button"
              onClick={onUndo}
              className="mt-1 rounded-[2px] text-[12px] font-medium text-accent-text hover:underline focus-ring"
            >
              {t('share.undo')}
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t('common.close')}
          className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink focus-ring"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}
