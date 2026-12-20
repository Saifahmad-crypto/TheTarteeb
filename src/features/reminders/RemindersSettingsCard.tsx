import { useTranslation } from 'react-i18next'
import { Bell, DeviceMobile, Info } from '@phosphor-icons/react'
import { isStandalone } from '../../lib/storage'
import { useSettings } from '../../hooks/useSettings'
import { Card, SectionLabel } from '../../components/ui/Card'

function isIos(): boolean {
  try {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  } catch {
    return false
  }
}

const LEAD_OPTIONS = [0, 5, 10] as const

export function RemindersSettingsCard() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  return (
    <Card>
      <div className="px-4 pt-4">
        <SectionLabel>{t('reminders.settingsSection')}</SectionLabel>
        <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('reminders.settingsHeading')}</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">{t('reminders.settingsBody')}</p>
        <ul className="mt-3 space-y-2 text-xs leading-relaxed text-muted">
          <li className="flex gap-2">
            <Bell size={14} className="mt-0.5 shrink-0 text-accent-text" />
            {t('reminders.settingsInApp')}
          </li>
          <li className="flex gap-2">
            <Info size={14} className="mt-0.5 shrink-0 text-muted" />
            {t('reminders.settingsCalendar')}
          </li>
        </ul>
        <div className="mt-3">
          <p className="label-text font-semibold text-ink">{t('reminders.leadLabel')}</p>
          <div
            className="mt-1.5 flex flex-wrap gap-1.5"
            role="group"
            aria-label={t('reminders.leadLabel')}
          >
            {LEAD_OPTIONS.map((minutes) => (
              <button
                key={minutes}
                type="button"
                aria-pressed={settings.reminderLeadMinutes === minutes}
                onClick={() => void updateSettings({ reminderLeadMinutes: minutes })}
                className={`focus-ring min-h-[44px] rounded-full border px-3 label-text transition-colors ${
                  settings.reminderLeadMinutes === minutes
                    ? 'border-accent bg-accent-soft text-accent-text'
                    : 'border-line text-muted hover:text-ink'
                }`}
              >
                {minutes === 0
                  ? t('reminders.leadOnTime')
                  : t('reminders.leadMinutes', { count: minutes })}
              </button>
            ))}
          </div>
        </div>
        {isIos() && !isStandalone() && (
          <p className="mt-3 flex gap-2 rounded-[2px] border border-line bg-field px-3 py-2.5 label-text leading-relaxed text-muted">
            <DeviceMobile size={14} className="mt-0.5 shrink-0 text-muted" />
            {t('reminders.iosInstall')}
          </p>
        )}
      </div>
    </Card>
  )
}
