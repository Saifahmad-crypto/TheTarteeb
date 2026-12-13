import { useTranslation } from 'react-i18next'
import { Sparkle } from '@phosphor-icons/react'
import { useSettings } from '../../hooks/useSettings'
import { Card, SectionLabel } from '../ui/Card'
import { Toggle } from '../ui/Toggle'

export function CelebrationsSettingsCard() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const celebrations = settings.celebrations

  return (
    <Card>
      <div className="px-4 pt-4">
        <SectionLabel>{t('celebrations.section')}</SectionLabel>
        <h2 className="mt-2 flex items-center gap-2 font-display text-[1.1875rem] leading-tight text-ink">
          <Sparkle size={18} aria-hidden="true" /> {t('celebrations.title')}
        </h2>
      </div>
      <div className="px-4 py-4">
        <Toggle
          label={t('celebrations.enabled')}
          description={t('celebrations.enabledHint')}
          checked={celebrations.enabled}
          onChange={(value) => void updateSettings({ celebrations: { ...celebrations, enabled: value } })}
        />
        <Toggle
          label={t('celebrations.haptics')}
          description={t('celebrations.hapticsHint')}
          checked={settings.vibration}
          onChange={(value) => void updateSettings({ vibration: value })}
        />
      </div>
    </Card>
  )
}
