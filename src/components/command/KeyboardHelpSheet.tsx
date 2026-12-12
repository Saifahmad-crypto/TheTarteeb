import { useTranslation } from 'react-i18next'
import { SHORTCUT_HELP } from '../../lib/keyboard'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'

export function KeyboardHelpSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  return (
    <Modal open={open} onClose={onClose} title={t('shortcuts.title')}>
      <ul className="divide-y divide-line">
        {SHORTCUT_HELP.map((entry) => (
          <li key={entry.labelKey} className="flex items-center justify-between gap-3 py-2.5">
            <span className="label-text text-ink">{t(entry.labelKey)}</span>
            <kbd className="shrink-0 rounded-xs border border-line bg-field px-2 py-1 label-text tabular-nums text-label">
              {entry.keys}
            </kbd>
          </li>
        ))}
      </ul>
      <div className="flex justify-end pt-4">
        <Button variant="ghost" onClick={onClose}>
          {t('common.close')}
        </Button>
      </div>
    </Modal>
  )
}
