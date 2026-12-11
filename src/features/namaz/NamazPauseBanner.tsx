import { useTranslation } from 'react-i18next'
import { MoonStars, Play, X } from '@phosphor-icons/react'
import { useTimer } from '../../hooks/useTimer'

export function NamazPauseBanner() {
  const { t } = useTranslation()
  const { prayerPause, resumeFromPrayer, dismissPrayerPause } = useTimer()
  if (!prayerPause) return null

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-3">
      <div
        role="status"
        aria-live="polite"
        className="flex items-center gap-3 rounded-[3px] border border-accent/35 bg-accent-soft px-4 py-3"
      >
        <MoonStars size={18} className="shrink-0 text-accent-text" />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-ink">{t('namaz.pause.title')}</p>
          <p className="mt-0.5 text-[11px] text-muted">{t('namaz.pause.body', { prayer: prayerPause.label })}</p>
        </div>
        <button
          type="button"
          onClick={resumeFromPrayer}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-[2px] border border-accent bg-accent px-2.5 text-[12px] font-medium text-on-accent transition-colors hover:bg-accent-hover focus-ring"
        >
          <Play size={12} weight="fill" /> {t('focus.resume')}
        </button>
        <button
          type="button"
          onClick={dismissPrayerPause}
          aria-label={t('namaz.pause.dismiss')}
          className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink focus-ring"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  )
}
