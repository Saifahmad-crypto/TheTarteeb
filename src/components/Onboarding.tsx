import { useEffect, useRef, useState } from 'react'
import { startDemo, storageKey } from '../lib/demo'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ArrowRight, DeviceMobile, DownloadSimple, Flask, LockSimple, X } from '@phosphor-icons/react'
import { useSettings } from '../hooks/useSettings'
import { setLanguage } from '../i18n'
import type { AppLanguage } from '../types'
import { Button } from './ui/Button'
import { MODULE_LIST, PRESET_IDS, PRESET_LABEL_KEYS, allModulesEnabled, enabledForPreset, isModuleOn, minimalModules, toggleModule, type OptionalModuleId } from '../modules/registry'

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

/**
 * The first-run tour. `preview` renders the same tour from Settings as a
 * read-only look (polish 4): no language, module or flag is ever written,
 * and closing it leaves the real tour state untouched.
 */
export function Onboarding({ onDone, preview = false }: { onDone?: () => void; preview?: boolean }) {
  const { t } = useTranslation()
  const { settings, updateSettings, ready } = useSettings()
  const [step, setStep] = useState(0)
  const [choice, setChoice] = useState<Record<OptionalModuleId, boolean>>(() => minimalModules())
  const choiceSavedRef = useRef(false)
  const paperChosenRef = useRef(false)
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
    if (!preview && ready && settings.onboardingDone) onDone?.()
  }, [preview, ready, settings.onboardingDone, onDone])

  if (!preview && ready && settings.onboardingDone) return null
  if (!preview && hintDone && !ready) return null

  // Short tour: language, one question, done. The feature cards stay
  // reachable as optional tips (button on the question step).
  const total = step >= 2 ? CARDS.length + 2 : 2
  const onLanguageStep = step === 0
  const onModulesStep = step === 1
  const card = CARDS[step - 2]
  const last = step === CARDS.length + 1
  const finish = async () => {
    // Preview never writes: it only closes itself.
    if (preview) {
      onDone?.()
      return
    }
    try {
      localStorage.setItem(storageKey('tarteeb.onboardingDone'), '1')
    } catch {
      // localStorage may be blocked; the settings flag still persists.
    }
    if (!choiceSavedRef.current) {
      choiceSavedRef.current = true
      // Skipping from the language card (before the choice card is shown)
      // hides nothing. Skipping on the choice card keeps its selection,
      // which defaults to Minimal.
      const enabled = step === 1 ? choice : allModulesEnabled()
      await updateSettings({
        onboardingDone: true,
        modules: { ...settings.modules, enabled, onboardingChoiceDone: true, tidyCardSeen: true },
        ...(paperChosenRef.current && step === 1
          ? {
              homeLayout: { ...settings.homeLayout, hidden: ['deadlines', 'habits', 'namaz'] as const },
              deskView: false
            }
          : {})
      })
    } else {
      await updateSettings({ onboardingDone: true })
    }
    onDone?.()
  }

  const pickLanguage = (language: AppLanguage) => {
    // In preview a language tap only advances the tour; the app language
    // stays exactly as it was.
    if (preview) {
      setStep(1)
      return
    }
    setLanguage(language)
    void updateSettings({ language })
    setStep(1)
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-scrim/45 px-4 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-16 sm:items-center sm:pb-4"
      role="dialog"
      aria-modal="true"
      aria-label={preview ? t('onboarding.previewLabel') : t('onboarding.dialogLabel')}
    >
      <div className="w-full max-w-md rounded-[6px] border border-line bg-surface p-5 shadow-paper">
        <div className="flex items-start justify-between gap-4">
          <p className="label-text font-semibold uppercase tracking-label text-ink">
            {t('onboarding.indicator', { step: step + 1, total })}
          </p>
          <button
            type="button"
            onClick={finish}
            aria-label={preview ? t('common.close') : t('onboarding.skipAria')}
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
                    className={`focus-ring flex items-center justify-between gap-3 rounded-[6px] border px-4 py-3 text-left transition-colors ${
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
        ) : onModulesStep ? (
          <>
            <h2 className="mt-4 font-display text-[1.5rem] leading-tight">{t('modules.onboarding.title')}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{t('modules.onboarding.body')}</p>
            <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label={t('modules.title')}>
              {PRESET_IDS.map((preset) => {
                const target = enabledForPreset(preset)
                const active = MODULE_LIST.every((m) => choice[m.id] === target[m.id])
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      paperChosenRef.current = preset === 'paper'
                      setChoice(enabledForPreset(preset))
                    }}
                    className={`focus-ring inline-flex min-h-[44px] items-center rounded-full border px-3 label-text font-medium transition-colors ${
                      active
                        ? 'border-accent bg-accent-soft text-accent-text'
                        : 'border-line text-muted hover:text-ink'
                    }`}
                  >
                    {t(PRESET_LABEL_KEYS[preset])}
                  </button>
                )
              })}
            </div>
            <p className="mt-2 label-text leading-relaxed text-muted">{t('modules.onboarding.minimalHint')}</p>
            <div className="mt-3 max-h-[36vh] overflow-y-auto">
              <ul className="divide-y divide-line">
                {MODULE_LIST.map((definition) => {
                  const on = isModuleOn({ enabled: choice }, definition.id)
                  const Icon = definition.icon
                  return (
                    <li key={definition.id}>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={on}
                        aria-label={t(definition.labelKey)}
                        onClick={() => {
                          paperChosenRef.current = false
                          setChoice((current) => toggleModule(current, definition.id, !on).enabled)
                        }}
                        className="focus-ring flex min-h-[44px] w-full items-center gap-3 py-2.5 text-left"
                      >
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-muted">
                          <Icon size={16} aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-ink">{t(definition.labelKey)}</span>
                          <span className="mt-0.5 block label-text leading-relaxed text-muted">
                            {t(definition.descriptionKey)}
                          </span>
                        </span>
                        <span
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                            on ? 'bg-accent' : 'bg-line'
                          }`}
                          aria-hidden="true"
                        >
                          <span
                            className={`block h-4 w-4 rounded-full bg-on-accent shadow-sm transition-transform ${
                              on ? 'translate-x-[24px]' : 'translate-x-0.5'
                            }`}
                          />
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
            <p className="mt-3 label-text leading-relaxed text-muted">{t('modules.onboarding.note')}</p>
            <p className="mt-1 label-text leading-relaxed text-muted">{t('modules.onboarding.skipHint')}</p>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="focus-ring mt-1 min-h-[44px] label-text font-medium text-accent-text"
            >
              {t('onboarding.seeTips')}
            </button>
          </>
        ) : (
          <>
            <p className="mt-3 grid h-12 w-12 place-items-center rounded-full bg-accent-soft text-accent-text">
              <card.Icon size={24} weight="bold" />
            </p>
            <h2 className="mt-4 font-display text-[1.5rem] leading-tight">{t(card.titleKey)}</h2>
            <p className="mt-2 min-h-[72px] text-sm leading-relaxed text-muted">{t(card.bodyKey)}</p>
            {'demo' in card && card.demo && !preview && (
              <Button
                variant="ghost"
                className="mt-3 w-full"
                onClick={() => startDemo({ language: settings.language, theme: settings.theme, accentColor: settings.accentColor, fontSize: settings.fontSize })}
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
            {preview ? t('common.close') : t('onboarding.skip')}
          </Button>
          {!onLanguageStep && (
            <Button
              size="sm"
              onClick={async () => {
                if (last) return finish()
                // Preview walks the whole tour without saving anything, and
                // keeps going past the modules step to reach the cards.
                if (preview) {
                  setStep((current) => current + 1)
                  return
                }
                if (onModulesStep && !choiceSavedRef.current) {
                  choiceSavedRef.current = true
                  await updateSettings({
                    modules: { ...settings.modules, enabled: choice, onboardingChoiceDone: true },
                    ...(paperChosenRef.current
                      ? {
                          homeLayout: { ...settings.homeLayout, hidden: ['deadlines', 'habits', 'namaz'] as const },
                          deskView: false
                        }
                      : {})
                  })
                }
                if (onModulesStep) return finish()
                setStep((current) => current + 1)
              }}
              className="min-w-[120px]"
            >
              {last || (onModulesStep && !preview) ? t('onboarding.finish') : t('onboarding.next')}{' '}
              <ArrowRight size={14} />
            </Button>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
