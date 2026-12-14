import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Flask } from '@phosphor-icons/react'
import { exitDemo } from '../../lib/demo'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'

/**
 * Permanent demo banner. Fixed directly above the bottom nav (58px) and
 * below the quick-add button (which shifts up in demo, see
 * GlobalQuickAdd), so nothing overlaps. Content gets extra bottom padding
 * in App while demo is active.
 */
export function DemoBanner() {
  const { t } = useTranslation()
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmExit, setConfirmExit] = useState(false)
  const [busy, setBusy] = useState(false)

  async function wipeDemo(): Promise<void> {
    setBusy(true)
    try {
      const m = await import('./seedDemo')
      await m.resetDemoDatabase()
    } catch {
      // Even if the wipe fails, exiting still returns to the real app.
    }
  }

  return (
    <>
      <div
        role="status"
        className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+58px)] z-[45] border-t border-line bg-accent-soft"
      >
        <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-1.5 px-4 py-2">
          <p className="flex items-center gap-1.5 text-center text-xs leading-snug text-ink">
            <Flask size={13} className="shrink-0 text-accent-text" aria-hidden="true" />
            {t('demo.banner')}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="focus-ring inline-flex min-h-[44px] items-center rounded-full border border-line bg-surface px-3 text-xs font-medium text-ink transition-colors hover:border-accent/60"
            >
              {t('demo.reset')}
            </button>
            <Button size="sm" className="min-h-[44px]" onClick={() => setConfirmExit(true)}>
              {t('demo.exit')}
            </Button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          // Close first: the wipe + reload is async and the modal must never
          // linger over the last screen (it would swallow clicks while the
          // demo database is being deleted).
          setConfirmReset(false)
          void wipeDemo().then(() => window.location.reload())
        }}
        title={t('demo.resetConfirmTitle')}
        body={t('demo.resetConfirmBody')}
        confirmLabel={t('demo.resetConfirm')}
      />
      <ConfirmDialog
        open={confirmExit}
        onClose={() => setConfirmExit(false)}
        onConfirm={() => {
          setConfirmExit(false)
          void wipeDemo().then(() => exitDemo())
        }}
        title={t('demo.exit')}
        body={t('demo.tryConfirmBody')}
        confirmLabel={t('demo.exit')}
      />
      {busy && <span className="sr-only" aria-live="polite" />}
    </>
  )
}
