import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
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
  const [showSummary, setShowSummary] = useState(false)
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
        <div className="mt-4 border-t border-line pt-3 pb-4">
          <button
            type="button"
            aria-expanded={showSummary}
            onClick={() => {
              const next = !showSummary
              setShowSummary(next)
              if (next) void updateSettings({ dataSummarySeenAt: new Date().toISOString() })
            }}
            className="focus-ring min-h-[44px] label-text font-medium text-accent-text"
          >
            {t('dataSummary.open')}
          </button>
          {showSummary && <DataSummary />}
        </div>
      </div>
    </Card>
  )
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function DataSummary() {
  const { t } = useTranslation()
  const stats = useLiveQuery(async () => {
    const [itemCount, sessionCount, vaultCount] = await Promise.all([
      db.items.count(),
      db.sessions.count(),
      db.vaultItems.count()
    ])
    const vaultBytes = (await db.vaultItems.toArray()).reduce(
      (sum, item) => sum + (item.size ?? 0),
      0
    )
    return { itemCount, sessionCount, vaultCount, vaultBytes }
  }, [])
  if (!stats) return null
  return (
    <ul className="mt-2 space-y-1 label-text text-muted" role="status">
      <li>{t('dataSummary.items', { count: stats.itemCount })}</li>
      <li>{t('dataSummary.sessions', { count: stats.sessionCount })}</li>
      <li>
        {t('dataSummary.vault', {
          count: stats.vaultCount,
          size: formatBytes(stats.vaultBytes)
        })}
      </li>
    </ul>
  )
}
