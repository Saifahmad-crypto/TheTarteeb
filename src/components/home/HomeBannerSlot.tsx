import { useEffect, useState } from 'react'
import { useSettings } from '../../hooks/useSettings'
import { useLiveQuery } from 'dexie-react-hooks'
import { useTranslation } from 'react-i18next'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { ArrowsClockwise, DeviceMobile, DownloadSimple, X } from '@phosphor-icons/react'
import { db } from '../../db/db'
import { getMeta, setMeta } from '../../db/actions'
import { checkDatabase } from '../../db/health'
import { relativeBackupLabel } from '../../lib/dates'
import { isDemoMode } from '../../lib/demo'
import { isIosInstallable } from '../../hooks/useInstallPrompt'
import { pickBanner } from '../../lib/homeContextual'
import { Button } from '../ui/Button'
import { ShareBackupButton } from '../backup/ShareBackupButton'
import type { Page } from '../../types'

const TWO_WEEKS = 14 * 24 * 60 * 60 * 1000
const DISMISS_FOR = 3 * 24 * 60 * 60 * 1000

type Navigate = (page: Page) => void

/**
 * The single Home banner slot (Phase 18b): data/storage warning first,
 * then the backup reminder, then the app update, then a tip. Lower-priority
 * banners wait; none stack. In demo mode the slot stays empty (the demo
 * banner is the one banner, as in 17e).
 */
export function HomeBannerSlot({ onNavigate }: { onNavigate: Navigate }) {
  const { t } = useTranslation()
  const [dbError, setDbError] = useState(false)
  useEffect(() => {
    let cancelled = false
    void checkDatabase().then((health) => {
      if (!cancelled) setDbError(!health.available)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const lastBackup = useLiveQuery(() => getMeta('lastBackupAt'), [])
  const firstUse = useLiveQuery(() => getMeta('firstUseAt'), [])
  const backupDismissedAt = useLiveQuery(() => getMeta('backupBannerDismissedAt'), [])
  const tipDismissedAt = useLiveQuery(() => getMeta('homeTipDismissedAt'), [])
  const itemCount = useLiveQuery(() => db.items.count(), [])
  const since = lastBackup ?? firstUse
  const backupDue =
    (itemCount ?? 0) > 0 &&
    !!since &&
    Date.now() - new Date(since).getTime() > TWO_WEEKS &&
    !(!!backupDismissedAt && Date.now() - new Date(backupDismissedAt).getTime() < DISMISS_FOR)

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker
  } = useRegisterSW()

  const { settings } = useSettings()
  const quietMode = settings.quietMode
  const [standalone] = useState(
    () =>
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true)
  )

  // Capture the browser's install prompt so the tip can offer a real button.
  const [installPrompt, setInstallPrompt] = useState<{
    prompt: () => Promise<void>
  } | null>(null)
  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as unknown as { prompt: () => Promise<void> })
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall)
  }, [])
  // The install tip waits until the user has done something here (at least
  // one item) — a first visit should start with the brain dump, not a tip.
  const tipVisible =
    !quietMode && !standalone && !tipDismissedAt && !isDemoMode() && (itemCount ?? 0) > 0

  const banner = pickBanner({
    dbError,
    backupDue,
    updateAvailable: needRefresh && !isDemoMode(),
    tipVisible,
    demo: isDemoMode()
  })

  if (!banner || banner === 'dbError') return null

  if (banner === 'backup') {
    return (
      <div className="rounded-xs border border-accent/35 bg-accent/[0.06] px-3.5 py-3" role="status">
        <div className="flex items-start gap-3">
          <DownloadSimple size={18} className="mt-0.5 shrink-0 text-accent-text" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-ink">{t('home.backupBanner.title')}</p>
            <p className="mt-0.5 label-text text-muted">
              {t('home.backupBanner.body', { label: relativeBackupLabel(lastBackup ?? null) })}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('backup')}
              className="focus-ring mt-1 inline-flex min-h-[44px] items-center label-text font-medium text-accent-text underline-offset-4 hover:underline"
            >
              {t('home.backupBanner.open')}
            </button>
          </div>
          <button
            type="button"
            aria-label={t('home.backupBanner.dismiss')}
            onClick={() => void setMeta('backupBannerDismissedAt', new Date().toISOString())}
            className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
          >
            <X size={16} />
          </button>
        </div>
        <ShareBackupButton showStatus={false} className="mt-2" />
      </div>
    )
  }

  if (banner === 'update') {
    return (
      <div className="rounded-xs border border-line bg-surface px-3.5 py-3 shadow-paper" role="status">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-text">
            <ArrowsClockwise size={18} weight="bold" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="label-text font-medium text-ink">{t('pwa.title')}</p>
            <p className="mt-0.5 label-text leading-relaxed text-muted">{t('pwa.body')}</p>
            <div className="mt-2.5 flex items-center gap-2">
              <Button size="sm" onClick={() => void updateServiceWorker(true)}>
                {t('pwa.update')}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setNeedRefresh(false)}>
                {t('pwa.later')}
              </Button>
            </div>
          </div>
          <button
            type="button"
            aria-label={t('pwa.dismiss')}
            onClick={() => setNeedRefresh(false)}
            className="focus-ring -mr-1 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-xs border border-line bg-surface px-3.5 py-3" role="status">
      <div className="flex items-start gap-3">
        <DeviceMobile size={18} className="mt-0.5 shrink-0 text-accent-text" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-ink">{t('onboarding.install.title')}</p>
          <p className="mt-0.5 label-text leading-relaxed text-muted">{t('onboarding.install.body')}</p>
          {installPrompt && (
            <Button
              size="sm"
              className="mt-2"
              onClick={() => {
                void installPrompt.prompt()
                setInstallPrompt(null)
              }}
            >
              <DownloadSimple size={14} /> {t('home.banner.install')}
            </Button>
          )}
          {!installPrompt && isIosInstallable() && (
            <p className="mt-2 label-text leading-relaxed text-ink">
              {t('home.banner.installIos')}
            </p>
          )}
        </div>
        <button
          type="button"
          aria-label={t('home.banner.tipDismiss')}
          onClick={() => void setMeta('homeTipDismissedAt', new Date().toISOString())}
          className="focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
