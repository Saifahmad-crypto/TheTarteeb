import { useTranslation } from 'react-i18next'
import { WarningCircle } from '@phosphor-icons/react'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import { isBackupOlder, type BackupPreview } from '../../lib/backup'

export interface DeviceCounts {
  tasks: number
  sessions: number
  namazLogs: number
  subjects: number
  accounts: number
}

interface BackupPreviewDialogProps {
  preview: BackupPreview | null
  deviceCounts: DeviceCounts
  deviceLastModifiedAt: string | null
  busy: boolean
  onClose: () => void
  onConfirm: () => void
}

function formatWhen(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export function BackupPreviewDialog({
  preview,
  deviceCounts,
  deviceLastModifiedAt,
  busy,
  onClose,
  onConfirm
}: BackupPreviewDialogProps) {
  const { t } = useTranslation()
  if (!preview) return null

  const rows = [
    { key: 'tasks', label: t('settings.preview.tasks'), backup: preview.tasks, device: deviceCounts.tasks },
    { key: 'sessions', label: t('settings.preview.sessions'), backup: preview.sessions, device: deviceCounts.sessions },
    { key: 'namaz', label: t('settings.preview.namaz'), backup: preview.namazLogs, device: deviceCounts.namazLogs },
    { key: 'subjects', label: t('settings.preview.subjects'), backup: preview.subjects, device: deviceCounts.subjects },
    { key: 'accounts', label: t('settings.preview.accounts'), backup: preview.accounts, device: deviceCounts.accounts }
  ]
  const older = isBackupOlder(preview.exportedAt, deviceLastModifiedAt)

  return (
    <Modal
      open
      onClose={onClose}
      title={t('settings.preview.title')}
      subtitle={preview.fileName}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-2 rounded-[2px] border border-line px-3 py-2.5 label-text">
          <span className="text-label">{t('settings.preview.compare')}</span>
          <span className="text-right text-label">{t('settings.preview.backupFile')}</span>
          <span className="text-right text-label">{t('settings.preview.device')}</span>
          {rows.map((row) => (
            <div key={row.key} className="col-span-3 grid grid-cols-[1fr_auto_auto] gap-x-3 border-t border-line/70 pt-2 text-ink">
              <span>{row.label}</span>
              <span className="text-right tabular-nums">{row.backup}</span>
              <span className="text-right tabular-nums">{row.device}</span>
            </div>
          ))}
        </div>

        <div className="space-y-1 label-text leading-relaxed text-muted">
          <p>
            {t('settings.preview.exported', { date: formatWhen(preview.exportedAt) })}
          </p>
          <p>
            {t('settings.preview.deviceChanged', { date: formatWhen(deviceLastModifiedAt) })}
          </p>
          <p>
            {t('settings.preview.schema', { version: preview.schemaVersion })}
            {preview.legacy ? t('settings.preview.legacy') : ''}
          </p>
          <p>{t('settings.preview.totalItems', { items: preview.items, ticks: preview.habitLogs })}</p>
        </div>

        {older && (
          <p className="flex items-start gap-2 border border-danger/35 bg-danger/[0.07] px-3 py-2 label-text leading-relaxed text-ink" role="alert">
            <WarningCircle size={16} className="mt-0.5 shrink-0 text-danger" weight="fill" />
            {t('settings.preview.older')}
          </p>
        )}

        <p className="border border-accent/30 bg-accent/[0.06] px-3 py-2 label-text leading-relaxed text-ink">
          {t('settings.preview.replace')}
        </p>
        <p className="label-text leading-relaxed text-muted">
          {t('settings.preview.warning')}
        </p>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            {t('settings.preview.cancel')}
          </Button>
          <Button onClick={onConfirm} disabled={busy}>
            {busy ? t('settings.preview.importing') : t('settings.preview.confirm')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
