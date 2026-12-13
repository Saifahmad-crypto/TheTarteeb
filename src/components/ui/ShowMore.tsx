interface ShowMoreProps {
  label: string
  onClick: () => void
}

/**
 * Row after a windowed list. It keeps the list height predictable and gives
 * keyboard and screen-reader users the same "load more" affordance as touch.
 */
export function ShowMore({ label, onClick }: ShowMoreProps) {
  return (
    <div className="border-t border-line p-2">
      <button
        type="button"
        onClick={onClick}
        className="flex min-h-[44px] w-full items-center justify-center rounded-xs px-3 text-sm text-accent-text transition-colors hover:bg-accent-soft focus-ring"
      >
        {label}
      </button>
    </div>
  )
}
