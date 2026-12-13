import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CloudSlash, Info, WarningOctagon, X } from '@phosphor-icons/react'
import { db } from '../db/db'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { useOtherTabs } from '../hooks/useOtherTabs'

type DbNotice = 'none' | 'update' | 'blocked'

const ROW = 'mx-auto flex max-w-2xl items-start gap-2.5 px-5 py-2.5 text-xs leading-relaxed'

/**
 * Calm, non-blocking notices about the things the app cannot control: the
 * network, another tab using the same database, and a database version change
 * from a newer tab. None of these stop local work.
 */
export function StatusBanners() {
  const { t } = useTranslation()
  const online = useOnlineStatus()
  const otherTabs = useOtherTabs()
  const [dbNotice, setDbNotice] = useState<DbNotice>('none')
  const [tabsDismissed, setTabsDismissed] = useState(false)

  useEffect(() => {
    const onVersionChange = () => setDbNotice('update')
    const onBlocked = () => setDbNotice('blocked')
    db.on('versionchange', onVersionChange)
    db.on('blocked', onBlocked)
    return () => {
      db.on('versionchange').unsubscribe(onVersionChange)
      db.on('blocked').unsubscribe(onBlocked)
    }
  }, [])

  const showTabs = otherTabs > 0 && !tabsDismissed

  if (dbNotice === 'none' && online && !showTabs) return null

  return (
    <>
      {dbNotice !== 'none' && (
        <div className="border-b border-danger/30 bg-danger/[0.07]" role="alert">
          <div className={ROW}>
            <WarningOctagon size={16} className="mt-0.5 shrink-0 text-danger" weight="fill" />
            <div className="min-w-0 flex-1">
              <p className="font-medium text-ink">
                {dbNotice === 'update' ? t('status.dbUpdateTitle') : t('status.dbBlockedTitle')}
              </p>
              <p className="mt-0.5 text-ink/80">
                {dbNotice === 'update' ? t('status.dbUpdateBody') : t('status.dbBlockedBody')}
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="focus-ring mt-1.5 min-h-[44px] rounded-xs px-2 font-semibold uppercase tracking-label text-accent-text"
              >
                {t('errors.reload')}
              </button>
            </div>
          </div>
        </div>
      )}

      {!online && (
        <div className="border-b border-accent/30 bg-accent-soft" role="status" aria-live="polite">
          <div className={ROW}>
            <CloudSlash size={16} className="mt-0.5 shrink-0 text-accent-text" weight="fill" />
            <div className="min-w-0 flex-1">
              <p className="font-medium text-ink">{t('status.offlineTitle')}</p>
              <p className="mt-0.5 text-ink/80">{t('status.offlineBody')}</p>
            </div>
          </div>
        </div>
      )}

      {showTabs && (
        <div className="border-b border-line bg-surface-2" role="status" aria-live="polite">
          <div className={ROW}>
            <Info size={16} className="mt-0.5 shrink-0 text-muted" weight="fill" />
            <div className="min-w-0 flex-1">
              <p className="font-medium text-ink">{t('status.tabsTitle')}</p>
              <p className="mt-0.5 text-ink/80">{t('status.tabsBody')}</p>
            </div>
            <button
              type="button"
              aria-label={t('common.close')}
              onClick={() => setTabsDismissed(true)}
              className="focus-ring -mr-2 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:bg-surface hover:text-ink"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}
    </>
  )
}
