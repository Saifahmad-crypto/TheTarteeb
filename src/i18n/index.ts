import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import type { AppLanguage } from '../types'
import en from './locales/en.json'
import hinglish from './locales/hinglish.json'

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
    en: { translation: en },
    hinglish: { translation: hinglish }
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

export function setLanguage(language: AppLanguage): void {
  if (i18n.language !== language) void i18n.changeLanguage(language)
  if (typeof document !== 'undefined') {
    document.documentElement.lang = htmlLang(language)
  }
}

export default i18n
