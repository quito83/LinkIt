export { en } from './en';
export { es } from './es';
export type { TranslationDictionary } from './en';
export { translate, type TranslationVars } from './translate';
export {
  I18nProvider,
  useI18n,
  type I18nContextValue,
  type LanguagePreference,
} from './I18nContext';
export {
  LANGUAGE_COOKIE_NAME,
  LANGUAGE_STORAGE_KEY,
  detectBrowserLanguage,
  parseAcceptLanguageHeader,
  parseSavedLanguage,
  resolveSupportedLanguage,
} from './detect';
