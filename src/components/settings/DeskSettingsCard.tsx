import { useTranslation } from 'react-i18next'
import { useSettings } from '../../hooks/useSettings'
import { Card, SectionLabel } from '../ui/Card'
import { Toggle } from '../ui/Toggle'

export function DeskSettingsCard() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()

  return (
    <Card>
      <div className="px-4 pt-4">
        <SectionLabel>{t('deskSettings.section')}</SectionLabel>
        <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('deskSettings.heading')}</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">{t('deskSettings.body')}</p>
      </div>
      <div className="mt-3 divide-y divide-line border-t border-line">
        <Toggle
          label={t('deskSettings.deskView')}
          description={t('deskSettings.deskViewHint')}
          checked={settings.deskView}
          onChange={(value) => void updateSettings({ deskView: value })}
        />
        <Toggle
          label={t('deskSettings.labels')}
          description={t('deskSettings.labelsHint')}
          checked={settings.showDeskLabels}
          onChange={(value) => void updateSettings({ showDeskLabels: value })}
        />
      </div>
    </Card>
  )
}
