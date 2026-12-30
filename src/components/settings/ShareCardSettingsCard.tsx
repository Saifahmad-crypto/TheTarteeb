import { useTranslation } from 'react-i18next'
import { Share } from '@phosphor-icons/react'
import { useSettings } from '../../hooks/useSettings'
import type { ShareCardSettings } from '../../types'
import { Card, SectionLabel } from '../ui/Card'
import { cn } from '../../lib/cn'
import { isModuleOn } from '../../modules/registry'

const THEMES: ShareCardSettings['cardTheme'][] = ['light', 'dark']
const STYLES: Array<{ id: NonNullable<ShareCardSettings['cardStyle']>; label: string }> = [
  { id: 'classic', label: 'Classic' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'bold', label: 'Bold' },
  { id: 'editorial', label: 'Editorial' }
]

export function ShareCardSettingsCard() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const share = settings.shareCard
  const namazOn = isModuleOn(settings.modules, 'namaz')
  const guitarOn = isModuleOn(settings.modules, 'guitar')

  const patch = (next: Partial<ShareCardSettings>) =>
    void updateSettings({ shareCard: { ...share, ...next } })

  return (
    <Card>
      <div className="px-4 pt-4">
        <SectionLabel>{t('settings.shareCard.cardTheme')}</SectionLabel>
        <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('week.shareCard')}</h2>
      </div>

      <div className="space-y-3 px-4 py-4">
        <div>
          <p className="mb-1.5 label-text uppercase tracking-label text-label">{t('settings.shareCard.cardTheme')}</p>
          <div className="flex gap-2">
            {THEMES.map((theme) => (
              <button
                key={theme}
                type="button"
                onClick={() => patch({ cardTheme: theme })}
                aria-pressed={share.cardTheme === theme}
                className={cn(
                  'min-h-[44px] rounded-full border px-3 label-text font-medium transition-colors focus-ring',
                  share.cardTheme === theme
                    ? 'border-accent bg-accent-soft text-accent-text'
                    : 'border-line text-muted hover:border-accent/50 hover:text-accent-text'
                )}
              >
                {t(`settings.shareCard.cardThemes.${theme}`)}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 label-text uppercase tracking-label text-label">Card style</p>
          <div className="flex flex-wrap gap-2">
            {STYLES.map((st) => {
              const active = (share.cardStyle ?? 'classic') === st.id
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => patch({ cardStyle: st.id })}
                  aria-pressed={active}
                  className={cn(
                    'min-h-[40px] rounded-full border px-3 label-text font-medium transition-colors focus-ring',
                    active
                      ? 'border-accent bg-accent-soft text-accent-text'
                      : 'border-line text-muted hover:border-accent/50 hover:text-accent-text'
                  )}
                >
                  {st.label}
                </button>
              )
            })}
          </div>
        </div>

        {namazOn && (
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 label-text text-ink">
            <Share size={14} /> {t('settings.shareCard.showNamaz')}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={share.showNamaz}
            aria-label={t('settings.shareCard.showNamaz')}
            onClick={() => patch({ showNamaz: !share.showNamaz })}
            className={cn(
              'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-ring',
              share.showNamaz ? 'bg-accent' : 'bg-line'
            )}
          >
            <span
              className={cn(
                'block h-4 w-4 rounded-full bg-on-accent shadow-sm transition-transform',
                share.showNamaz ? 'translate-x-[24px]' : 'translate-x-0.5'
              )}
            />
          </button>
        </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <span className="label-text text-ink">{t('settings.shareCard.showTaskTitles')}</span>
          <button
            type="button"
            role="switch"
            aria-checked={share.showTaskTitles}
            aria-label={t('settings.shareCard.showTaskTitles')}
            onClick={() => patch({ showTaskTitles: !share.showTaskTitles })}
            className={cn(
              'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-ring',
              share.showTaskTitles ? 'bg-accent' : 'bg-line'
            )}
          >
            <span
              className={cn(
                'block h-4 w-4 rounded-full bg-on-accent shadow-sm transition-transform',
                share.showTaskTitles ? 'translate-x-[24px]' : 'translate-x-0.5'
              )}
            />
          </button>
        </div>

        {guitarOn && (
        <div className="flex items-center justify-between gap-3">
          <span className="label-text text-ink">{t('settings.shareCard.guitarMinutes')}</span>
          <button
            type="button"
            role="switch"
            aria-checked={share.guitarMinutes}
            aria-label={t('settings.shareCard.guitarMinutes')}
            onClick={() => patch({ guitarMinutes: !share.guitarMinutes })}
            className={cn(
              'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-ring',
              share.guitarMinutes ? 'bg-accent' : 'bg-line'
            )}
          >
            <span
              className={cn(
                'block h-4 w-4 rounded-full bg-on-accent shadow-sm transition-transform',
                share.guitarMinutes ? 'translate-x-[24px]' : 'translate-x-0.5'
              )}
            />
          </button>
        </div>
        )}
      </div>
    </Card>
  )
}
