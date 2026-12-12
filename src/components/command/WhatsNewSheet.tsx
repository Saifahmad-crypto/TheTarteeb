import { useTranslation } from 'react-i18next'
import { whatsNewBullets, WHATS_NEW } from '../../lib/whatsNew'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import { cn } from '../../lib/cn'

function Bullets({ version }: { version: string }) {
  const { t, i18n } = useTranslation()
  const language = i18n.language?.startsWith('hi') ? 'hinglish' : 'en'
  const bullets = whatsNewBullets(version, language as 'en' | 'hinglish')
  void t
  return (
    <ul className="space-y-2">
      {bullets.map((bullet) => (
        <li key={bullet} className="flex items-start gap-2 text-sm leading-relaxed text-muted">
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
          <span>{bullet}</span>
        </li>
      ))}
    </ul>
  )
}

export function WhatsNewSheet({
  open,
  version,
  onClose
}: {
  open: boolean
  version: string | null
  onClose: () => void
}) {
  const { t } = useTranslation()
  return (
    <Modal open={open && version != null} onClose={onClose} title={t('whatsNew.title')}>
      <div className="space-y-4">
        {version && <Bullets version={version} />}
        <div className="flex justify-end pt-2">
          <Button onClick={onClose}>{t('whatsNew.gotIt')}</Button>
        </div>
      </div>
    </Modal>
  )
}

export function WhatsNewHistory() {
  const { t, i18n } = useTranslation()
  const language = i18n.language?.startsWith('hi') ? 'hinglish' : 'en'
  return (
    <div className="space-y-4">
      {[...WHATS_NEW].reverse().map((entry) => (
        <div key={entry.version} className={cn('border-b border-line pb-4 last:border-b-0 last:pb-0')}>
          <p className="label-text font-semibold uppercase tracking-label text-accent-text">v{entry.version}</p>
          <div className="mt-2">
            <Bullets version={entry.version} />
          </div>
          <span className="sr-only">{language}</span>
        </div>
      ))}
      <p className="label-text text-muted">{t('whatsNew.history')}</p>
    </div>
  )
}
