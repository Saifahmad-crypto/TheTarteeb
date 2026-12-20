import { useTranslation } from 'react-i18next'
import { BellRinging, X } from '@phosphor-icons/react'
import { useReminders } from './useReminders'

export function ReminderToaster({ hidden = false }: { hidden?: boolean }) {
  const { t } = useTranslation()
  const { toasts, dismiss } = useReminders()
  // While locked the watcher keeps firing system notifications, but no
  // in-app toast (which would show private titles) is rendered.
  if (hidden || toasts.length === 0) return null

  return (
    <div
      className="ui-chrome fixed bottom-[calc(env(safe-area-inset-bottom)+84px)] left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 space-y-2"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.key}
          className="flex items-start gap-3 rounded-[6px] border border-accent/35 bg-surface px-4 py-3 shadow-paper"
        >
          <BellRinging size={17} className="mt-0.5 shrink-0 text-accent-text" />
          <div className="min-w-0 flex-1">
            <p className="label-text font-medium text-ink">{t('reminders.toastTitle')}</p>
            <p className="selectable mt-0.5 truncate text-xs text-ink/90">{toast.title}</p>
            <p className="mt-0.5 label-text text-muted">{toast.when}</p>
          </div>
          <button
            type="button"
            onClick={() => dismiss(toast.key)}
            aria-label={t('reminders.dismissToast')}
            className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-ring"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}
