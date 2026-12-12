import { useTranslation } from 'react-i18next'
import { WhatsNewHistory } from '../components/command/WhatsNewSheet'
import { SectionLabel } from '../components/ui/Card'

export function WhatsNewPage() {
  const { t } = useTranslation()
  return (
    <div className="space-y-4">
      <div className="px-1">
        <SectionLabel>{t('whatsNew.title')}</SectionLabel>
        <h1 className="mt-2 font-display text-[1.625rem] leading-tight">{t('whatsNew.title')}</h1>
        <p className="mt-1 text-sm leading-relaxed text-muted">{t('whatsNew.history')}</p>
      </div>
      <div className="px-1">
        <WhatsNewHistory />
      </div>
    </div>
  )
}
