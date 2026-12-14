import { useEffect, useRef, useState } from 'react'
import { startDemo, storageKey } from '../lib/demo'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, DeviceMobile, DownloadSimple, Flask, LockSimple, X } from '@phosphor-icons/react'
import { useSettings } from '../hooks/useSettings'
import { setLanguage } from '../i18n'
import type { AppLanguage } from '../types'
import { Button } from './ui/Button'

const CARDS = [
  {
    titleKey: 'onboarding.data.title',
    bodyKey: 'onboarding.data.body',
    Icon: LockSimple
  },
  {
    titleKey: 'onboarding.backup.title',
    bodyKey: 'onboarding.backup.body',
    Icon: DownloadSimple
  },
  {
    titleKey: 'onboarding.install.title',
    bodyKey: 'onboarding.install.body',
    Icon: DeviceMobile
  },
  {
    titleKey: 'demo.onboardingTitle',
    bodyKey: 'demo.onboardingBody',
    Icon: Flask,
    demo: true
  }
]

const LANGUAGE_OPTIONS: Array<{ value: AppLanguage; labelKey: string; hintKey: string }> = [
  { value: 'en', labelKey: 'settings.language.english', hintKey: 'settings.language.englishHint' },
  { value: 'hinglish', labelKey: 'settings.language.hinglish', hintKey: 'settings.language.hinglishHint' }
]

export function Onboarding({ onDone }: { onDone?: () => void }) {
  const { t } = useTranslation()
  const { settings, updateSettings, ready } = useSettings()
  const [step, setStep] = useState(0)
  // The first card paints before IndexedDB opens. If the user picks a language
  // in that window, settings becoming ready must not throw them back to step 0.
  const readyOnce = useRef(false)
  // A synchronous hint lets the first-run card paint before IndexedDB opens.
  // Settings still owns the truth; the hint only avoids a blank delay/flash.
  const [hintDone] = useState(() => {
    try {
      return localStorage.getItem(storageKey('tarteeb.onboardingDone')) === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    if (!ready) return
    if (!readyOnce.current) {
      readyOnce.current = true
      return
    }
    // Data was deleted or reset: the tutorial starts from the language card.
    if (!settings.onboardingDone) setStep(0)
  }, [ready, settings.onboardingDone])

  useEffect(() => {
    if (ready && settings.onboardingDone) onDone?.()
  }, [ready, settings.onboardingDone, onDone])

  if (ready && settings.onboardingDone) return null
  if (hintDone && !ready) return null

  const total = CARDS.length + 1
  const onLanguageStep = step === 0
  const card = CARDS[step - 1]
  const last = step === CARDS.length
  const finish = async () => {
    try {
      localStorage.setItem(storageKey('tarteeb.onboardingDone'), '1')
    } catch {
      // localStorage may be blocked; the settings flag still persists.
    }
    await updateSettings({ onboardingDone: true })
    onDone?.()
  }

  const pickLanguage = (language: AppLanguage) => {
    setLanguage(language)
    void updateSettings({ language })
    setStep(1)
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-scrim/45 px-4 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-16 sm:items-center sm:pb-4"
      role="dialog"
      aria-modal="true"
      aria-label={t('onboarding.dialogLabel')}
    >
      <div className="w-full max-w-md rounded-[6px] border border-line bg-surface p-5 shadow-paper">
        <div className="flex items-start justify-between gap-4">
          <p className="label-text font-semibold uppercase tracking-label text-ink">
            {t('onboarding.indicator', { step: step + 1, total })}
          </p>
          <button
            type="button"
            onClick={finish}
            aria-label={t('onboarding.skipAria')}
            className="focus-ring -mr-2 -mt-2 grid h-11 w-11 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
          >
            <X size={18} />
          </button>
        </div>

        {onLanguageStep ? (
          <>
            <p className="mt-3 grid h-12 w-12 place-items-center rounded-full bg-accent-soft text-accent-text">
              <LockSimple size={24} weight="bold" />
            </p>
            <h2 className="mt-4 font-display text-[1.5rem] leading-tight">{t('onboarding.language.title')}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t('onboarding.language.body')}</p>
            <div className="mt-4 grid gap-2">
              {LANGUAGE_OPTIONS.map((option) => {
                const active = settings.language === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => pickLanguage(option.value)}
                    className={`focus-ring flex items-center justify-between gap-3 rounded-[3px] border px-4 py-3 text-left transition-colors ${
                      active ? 'border-accent bg-accent-soft/60 text-ink' : 'border-line text-ink hover:border-accent/40'
                    }`}
                  >
                    <span>
                      <span className="block text-sm font-medium">{t(option.labelKey)}</span>
                      <span className="mt-0.5 block label-text text-muted">{t(option.hintKey)}</span>
                    </span>
                    {active && <span className="label-text uppercase tracking-label text-accent-text">{t('settings.language.active')}</span>}
                  </button>
                )
              })}
            </div>
          </>
        ) : (
          <>
            <p className="mt-3 grid h-12 w-12 place-items-center rounded-full bg-accent-soft text-accent-text">
              <card.Icon size={24} weight="bold" />
            </p>
            <h2 className="mt-4 font-display text-[1.5rem] leading-tight">{t(card.titleKey)}</h2>
            <p className="mt-2 min-h-[72px] text-sm leading-relaxed text-muted">{t(card.bodyKey)}</p>
            {'demo' in card && card.demo && (
              <Button
                variant="ghost"
                className="mt-3 w-full"
                onClick={() => startDemo({ language: settings.language, theme: settings.theme })}
              >
                <Flask size={15} /> {t('demo.onboardingButton')}
              </Button>
            )}
          </>
        )}

        <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
          {Array.from({ length: total }, (_, index) => (
            <span
              key={index}
              className={`h-1.5 rounded-full transition-all ${index === step ? 'w-6 bg-accent' : 'w-1.5 bg-line'}`}
            />
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <Button variant="ghost" size="sm" onClick={finish}>
            {t('onboarding.skip')}
          </Button>
          {!onLanguageStep && (
            <Button
              size="sm"
              onClick={() => (last ? finish() : setStep((current) => current + 1))}
              className="min-w-[120px]"
            >
              {last ? t('onboarding.finish') : t('onboarding.next')} <ArrowRight size={14} />
            </Button>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
