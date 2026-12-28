interface NotFoundViewProps {
  onHome: () => void
}

export function NotFoundView({ onHome }: NotFoundViewProps) {
  return (
    <div className="flex min-h-[60svh] flex-col items-center justify-center px-6 text-center">
      <div className="rounded-3xl border border-line bg-surface px-8 py-10 shadow-sm">
        <p className="font-display text-6xl font-bold tracking-tight text-ink">404</p>
        <p className="mt-3 text-base font-semibold text-ink underline decoration-accent decoration-wavy underline-offset-4">
          Page not found
        </p>
        <p className="mt-2 max-w-xs text-xs text-muted">
          Looks like this page wandered off. Let’s get you back to your workspace.
        </p>
        <button
          type="button"
          onClick={onHome}
          className="mt-6 inline-flex min-h-[44px] items-center rounded-full bg-accent px-5 py-2 text-sm font-semibold text-on-accent transition hover:opacity-90"
        >
          Back to Home
        </button>
      </div>
    </div>
  )
}
