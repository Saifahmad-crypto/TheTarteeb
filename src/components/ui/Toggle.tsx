interface ToggleProps {
  label: string
  description: string
  checked: boolean
  onChange: (value: boolean) => void
}

export function Toggle({ label, description, checked, onChange }: ToggleProps) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3">
      <span className="min-w-0">
        <span className="block text-[13px] text-ink">{label}</span>
        <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">{description}</span>
      </span>
      <span
        className={
          checked
            ? 'relative h-6 w-11 shrink-0 rounded-full bg-accent transition-colors'
            : 'relative h-6 w-11 shrink-0 rounded-full bg-line transition-colors'
        }
        aria-hidden="true"
      >
        <span
          className={
            checked
              ? 'absolute left-[22px] top-[3px] h-[18px] w-[18px] rounded-full bg-surface shadow-paper transition-all'
              : 'absolute left-[3px] top-[3px] h-[18px] w-[18px] rounded-full bg-surface shadow-paper transition-all'
          }
        />
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="sr-only"
        aria-label={label}
      />
    </label>
  )
}
