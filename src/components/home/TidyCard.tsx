import { useTranslation } from 'react-i18next'
import { Sparkle, X } from '@phosphor-icons/react'
import { useSettings } from '../../hooks/useSettings'
import { isDemoMode } from '../../lib/demo'
import type { Page } from '../../types'

/**
 * One-time card for people who finished onboarding before modules existed.
 * Never shown to brand-new users (their choice card already ran).
 */
export function TidyCard({
  onNavigate
}: {
  onNavigate: (page: Page, options?: { section?: string }) => void
}) {
  const { t } = useTranslation()
  const { settings, updateSettings, ready } = useSettings()
  if (!ready || isDemoMode()) return null
  if (!settings.onboardingDone) return null
  if (settings.modules.onboardingChoiceDone) return null
  if (settings.modules.tidyCardSeen) return null

  return (
    <div
      className="flex items-start gap-3 rounded-[2px] border border-line bg-surface-2/50 px-3.5 py-3"
      role="status"
    >
      <Sparkle size={16} className="mt-0.5 shrink-0 text-accent-text" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-ink">{t('modules.tidy.title')}</p>
        <p className="mt-0.5 label-text leading-relaxed text-muted">{t('modules.tidy.body')}</p>
        <button
          type="button"
          onClick={() => onNavigate('settings', { section: 'modules' })}
          className="focus-ring mt-1 inline-flex min-h-[44px] items-center label-text font-semibold uppercase tracking-label text-accent-text"
        >
          {t('modules.tidy.open')}
        </button>
      </div>
      <button
        type="button"
        aria-label={t('modules.tidy.dismiss')}
        onClick={() =>
          void updateSettings({
            modules: { ...settings.modules, tidyCardSeen: true }
          })
        }
        className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:text-ink"
      >
        <X size={16} />
      </button>
    </div>
  )
}
