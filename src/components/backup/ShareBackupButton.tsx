import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ShareNetwork } from '@phosphor-icons/react'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import { shareBackup } from '../../lib/backup'
import { cn } from '../../lib/cn'

interface ShareBackupButtonProps {
  className?: string
  showStatus?: boolean
}

/**
 * One share flow used by the Backup screen and the Home banner. The privacy
 * reminder is shown before the operating system share sheet opens.
 */
export function ShareBackupButton({ className, showStatus = true }: ShareBackupButtonProps) {
  const { t } = useTranslation()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')

  async function runShare() {
    setBusy(true)
    setStatus('')
    try {
      const result = await shareBackup()
      setStatus(
        result.outcome === 'shared'
          ? t('backup.shared')
          : t('backup.downloaded', { filename: result.filename })
      )
      setConfirmOpen(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={cn(showStatus && 'space-y-2', className)}>
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        disabled={busy}
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xs border border-accent/50 px-4 text-sm font-medium text-accent-text transition-colors hover:bg-accent/10 focus-ring disabled:opacity-50"
      >
        <ShareNetwork size={16} />
        {busy ? t('backup.sharing') : t('backup.share')}
      </button>

      {showStatus && status && (
        <p className="label-text leading-relaxed text-success" role="status" aria-live="polite">
          {status}
        </p>
      )}

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={t('backup.shareConfirmTitle')}
        subtitle={t('backup.privacyTitle')}
      >
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-muted">{t('backup.shareConfirmBody')}</p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={() => setConfirmOpen(false)} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button onClick={() => void runShare()} disabled={busy}>
              {busy ? t('backup.sharing') : t('backup.shareConfirm')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
