import { CheckCircle, Sparkle, WarningCircle, WifiSlash } from '@phosphor-icons/react'

interface StateViewProps {
  variant: 'empty' | 'loading' | 'error' | 'success' | 'offline' | 'skeleton'
  title?: string
  description?: string
  actionLabel?: string
  onAction?: () => void
}

export function StateView({ variant, title, description, actionLabel, onAction }: StateViewProps) {
  if (variant === 'skeleton') {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading content">
        <div className="h-14 animate-pulse rounded-2xl bg-surface-2" />
        <div className="h-14 animate-pulse rounded-2xl bg-surface-2" />
        <div className="h-14 w-3/4 animate-pulse rounded-2xl bg-surface-2" />
      </div>
    )
  }

  if (variant === 'loading') {
    return (
      <div className="paper flex items-center gap-3 rounded-2xl border border-line p-4" aria-busy="true">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-accent border-t-transparent" />
        <div>
          <p className="text-sm font-semibold text-ink">{title ?? 'Loading…'}</p>
          {description && <p className="text-xs text-muted">{description}</p>}
        </div>
      </div>
    )
  }

  const Icon =
    variant === 'error'
      ? WarningCircle
      : variant === 'success'
        ? CheckCircle
        : variant === 'offline'
          ? WifiSlash
          : Sparkle

  const iconColor =
    variant === 'error'
      ? 'text-danger'
      : variant === 'offline'
        ? 'text-warning'
        : 'text-accent-text'

  return (
    <div className="paper rounded-2xl border border-line px-5 py-6 text-center">
      <Icon size={28} weight="duotone" className={`mx-auto ${iconColor}`} />
      <p className="mt-2 text-sm font-semibold text-ink">
        {title ??
          (variant === 'empty'
            ? 'Nothing here yet'
            : variant === 'error'
              ? 'Something went wrong'
              : variant === 'offline'
                ? 'You are offline'
                : 'Done!')}
      </p>
      {description && <p className="mt-1 text-xs text-muted">{description}</p>}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex min-h-[40px] items-center rounded-full bg-accent px-4 py-1.5 text-xs font-semibold text-on-accent"
        >
          {actionLabel}
        </button>
      )}
    </div>
  )
}
