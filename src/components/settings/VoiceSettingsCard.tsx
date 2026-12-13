import { useTranslation } from 'react-i18next'
import { Microphone } from '@phosphor-icons/react'
import { useSettings } from '../../hooks/useSettings'
import { voiceSupported } from '../../lib/voice'
import type { VoiceSettings } from '../../types'
import { Card, SectionLabel } from '../ui/Card'
import { cn } from '../../lib/cn'

const LANGS: VoiceSettings['lang'][] = ['en-IN', 'hi-IN']

export function VoiceSettingsCard() {
  const { t } = useTranslation()
  const { settings, updateSettings } = useSettings()
  const supported = voiceSupported()

  return (
    <Card>
      <div className="px-4 pt-4">
        <SectionLabel>{t('settings.voice.enabled')}</SectionLabel>
        <h2 className="mt-2 font-display text-[1.1875rem] leading-tight">{t('settings.voice.enabled')}</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">{t('about.voicePrivacy')}</p>
      </div>

      <div className="space-y-3 px-4 py-4">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 label-text text-ink">
            <Microphone size={14} /> {t('settings.voice.enabled')}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={settings.voice.enabled}
            aria-label={t('settings.voice.enabled')}
            onClick={() => void updateSettings({ voice: { ...settings.voice, enabled: !settings.voice.enabled } })}
            className={cn(
              'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-ring',
              settings.voice.enabled ? 'bg-accent' : 'bg-line'
            )}
          >
            <span
              className={cn(
                'block h-4 w-4 rounded-full bg-on-accent shadow-sm transition-transform',
                settings.voice.enabled ? 'translate-x-[24px]' : 'translate-x-0.5'
              )}
            />
          </button>
        </div>

        <div>
          <p className="mb-1.5 label-text uppercase tracking-label text-label">{t('settings.voice.lang')}</p>
          <div className="flex flex-wrap gap-2">
            {LANGS.map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => void updateSettings({ voice: { ...settings.voice, lang } })}
                aria-pressed={settings.voice.lang === lang}
                className={cn(
                  'min-h-[44px] rounded-full border px-3 label-text font-medium transition-colors focus-ring',
                  settings.voice.lang === lang
                    ? 'border-accent bg-accent-soft text-accent-text'
                    : 'border-line text-muted hover:border-accent/50 hover:text-accent-text'
                )}
              >
                {t(`settings.voice.langs.${lang}`)}
              </button>
            ))}
          </div>
          <p className="mt-1.5 label-text leading-relaxed text-muted">{t('settings.voice.hindiNote')}</p>
        </div>

        {!supported && (
          <p className="label-text leading-relaxed text-muted">{t('settings.voice.unsupported')}</p>
        )}
      </div>
    </Card>
  )
}
