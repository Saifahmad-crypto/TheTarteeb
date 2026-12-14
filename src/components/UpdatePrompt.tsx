import { useTranslation } from 'react-i18next'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { ArrowsClockwise, X } from '@phosphor-icons/react'
import { Button } from './ui/Button'
import { isDemoMode } from '../lib/demo'

/**
 * Prompt instead of autoUpdate: an open focus timer is never cut off.
 * The user decides when to load the new shell.
 */
export function UpdatePrompt({ hidden = false }: { hidden?: boolean }) {
  const { t } = useTranslation()
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker
  } = useRegisterSW()

  // Service-worker update prompts are suppressed while demo is running.
  // On Home the single banner slot owns the update message (Phase 18b).
  if (!needRefresh || hidden || isDemoMode()) return null

  return (
    <div className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+76px)] z-40 mx-auto max-w-md rounded-[4px] border border-line bg-surface px-4 py-3 shadow-paper">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-text">
          <ArrowsClockwise size={18} weight="bold" />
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
          className="focus-ring -mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
