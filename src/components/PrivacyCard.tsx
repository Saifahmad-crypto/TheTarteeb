import { ShieldCheck } from '@phosphor-icons/react'

export function PrivacyCard() {
  return (
    <div className="paper rounded-2xl border border-line px-4 py-4">
      <div className="flex items-start gap-3">
        <ShieldCheck size={22} className="mt-0.5 shrink-0 text-accent-text" />
        <div className="space-y-1">
          <p className="text-sm font-semibold text-ink">Privacy &amp; Data Control</p>
          <p className="text-xs leading-relaxed text-muted">
            Your tasks, habits, notes, and focus logs stay on your device (IndexedDB). No ads, no hidden trackers, and you can export or wipe your local data anytime from Backup.
          </p>
        </div>
      </div>
    </div>
  )
}
