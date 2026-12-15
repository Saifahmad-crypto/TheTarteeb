import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import type { AppLanguage } from '../types'
import en from './locales/en.json'

export const LANGUAGES: Array<{ value: AppLanguage; labelKey: string }> = [
  { value: 'en', labelKey: 'settings.language.english' },
  { value: 'hinglish', labelKey: 'settings.language.hinglish' }
]

export const DEFAULT_LANGUAGE: AppLanguage = 'en'

/** `hinglish` is written in Roman script, so `hi-Latn` is the honest HTML tag. */
export function htmlLang(language: AppLanguage): string {
  return language === 'hinglish' ? 'hi-Latn' : 'en'
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en }
  },
  lng: DEFAULT_LANGUAGE,
  fallbackLng: 'en',
  supportedLngs: ['en', 'hinglish'],
  interpolation: { escapeValue: false },
  returnNull: false,
  // Missing Hinglish keys fall through to English instead of a raw key.
  saveMissing: false,
  react: { useSuspense: false }
})

let hinglishLoaded = false
let hinglishLoading: Promise<void> | null = null

/** Load the Hinglish bundle on first use (keeps ~97 KB raw out of initial JS). */
export function ensureLanguageResources(language: AppLanguage): Promise<void> {
  if (language !== 'hinglish' || hinglishLoaded) return Promise.resolve()
  hinglishLoading ??= import('./locales/hinglish.json').then((mod) => {
    i18n.addResourceBundle('hinglish', 'translation', mod.default, false, true)
    hinglishLoaded = true
  })
  return hinglishLoading
}

// Any direct changeLanguage('hinglish') call (tests, future code) also
// loads the lazy bundle first, so callers never see silent English fallback.
const originalChangeLanguage = i18n.changeLanguage.bind(i18n)
i18n.changeLanguage = (async (lng?: string | string[]) => {
  if (lng === 'hinglish') await ensureLanguageResources('hinglish')
  return originalChangeLanguage(lng as AppLanguage)
}) as typeof i18n.changeLanguage

export function setLanguage(language: AppLanguage): void {
  const apply = () => {
    if (i18n.language !== language) void i18n.changeLanguage(language)
    if (typeof document !== 'undefined') {
      document.documentElement.lang = htmlLang(language)
    }
  }
  if (language === 'hinglish' && !hinglishLoaded) {
    void ensureLanguageResources(language).then(apply)
  } else {
    apply()
  }
}

export default i18n
