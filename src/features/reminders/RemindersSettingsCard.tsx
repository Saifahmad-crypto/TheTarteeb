import { useTranslation } from 'react-i18next'
import { Bell, DeviceMobile, Info } from '@phosphor-icons/react'
import { isStandalone } from '../../lib/storage'
import { Card, SectionLabel } from '../../components/ui/Card'

function isIos(): boolean {
  try {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  } catch {
    return false
  }
}

export function RemindersSettingsCard() {
  const { t } = useTranslation()
  return (
    <Card>
      <div className="px-4 pt-4">
        <SectionLabel>{t('reminders.settingsSection')}</SectionLabel>
        <h2 className="mt-2 font-display text-[19px] leading-tight">{t('reminders.settingsHeading')}</h2>
        <p className="mt-1.5 text-[12px] leading-relaxed text-muted">{t('reminders.settingsBody')}</p>
        <ul className="mt-3 space-y-2 text-[12px] leading-relaxed text-muted">
          <li className="flex gap-2">
            <Bell size={14} className="mt-0.5 shrink-0 text-accent-text" />
            {t('reminders.settingsInApp')}
          </li>
          <li className="flex gap-2">
            <Info size={14} className="mt-0.5 shrink-0 text-muted" />
            {t('reminders.settingsCalendar')}
          </li>
        </ul>
        {isIos() && !isStandalone() && (
          <p className="mt-3 flex gap-2 rounded-[2px] border border-line bg-field px-3 py-2.5 text-[11px] leading-relaxed text-muted">
            <DeviceMobile size={14} className="mt-0.5 shrink-0 text-muted" />
            {t('reminders.iosInstall')}
          </p>
        )}
      </div>
    </Card>
  )
}
