'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Language } from '@/types/game';
import {
  LANGUAGE_COOKIE_NAME,
  LANGUAGE_STORAGE_KEY,
  detectBrowserLanguage,
  parseSavedLanguage,
} from './detect';
import { translate, type TranslationVars } from './translate';

export type LanguagePreference = 'auto' | Language;

export interface I18nContextValue {
  language: Language;
  languagePreference: LanguagePreference;
  setLanguage: (lang: Language) => void;
  resetToAutoLanguage: () => void;
  toggleLanguage: () => void;
  t: (key: string, vars?: TranslationVars) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function writeLanguageCookie(value: Language | null): void {
  if (typeof document === 'undefined') return;
  try {
    if (value) {
      document.cookie = `${LANGUAGE_COOKIE_NAME}=${value}; path=/; max-age=31536000; samesite=lax`;
    } else {
      document.cookie = `${LANGUAGE_COOKIE_NAME}=; path=/; max-age=0; samesite=lax`;
    }
  } catch {
    // Ignore cookie errors in restricted webviews
  }
}

export function I18nProvider({
  children,
  initialLanguage = 'en',
}: {
  children: ReactNode;
  initialLanguage?: Language;
}) {
  const [language, setLanguageState] = useState<Language>(initialLanguage);
  const [languagePreference, setLanguagePreference] = useState<LanguagePreference>('auto');

  useEffect(() => {
    let saved: Language | null = null;
    try {
      saved = parseSavedLanguage(window.localStorage.getItem(LANGUAGE_STORAGE_KEY));
    } catch {
      // Ignore storage access errors in restricted webviews
    }

    if (saved) {
      setLanguagePreference(saved);
      setLanguageState(saved);
      writeLanguageCookie(saved);
      return;
    }

    setLanguagePreference('auto');
    setLanguageState(detectBrowserLanguage());

    const handleLanguageChange = () => {
      let currentSaved: Language | null = null;
      try {
        currentSaved = parseSavedLanguage(window.localStorage.getItem(LANGUAGE_STORAGE_KEY));
      } catch {
        // Ignore storage access errors
      }
      if (!currentSaved) {
        setLanguageState(detectBrowserLanguage());
      }
    };

    window.addEventListener('languagechange', handleLanguageChange);
    return () => {
      window.removeEventListener('languagechange', handleLanguageChange);
    };
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  const setLanguage = useCallback((lang: Language) => {
    setLanguagePreference(lang);
    setLanguageState(lang);
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    } catch {
      // Ignore storage write errors
    }
    writeLanguageCookie(lang);
  }, []);

  const resetToAutoLanguage = useCallback(() => {
    setLanguagePreference('auto');
    try {
      window.localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    } catch {
      // Ignore storage write errors
    }
    writeLanguageCookie(null);
    setLanguageState(detectBrowserLanguage());
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage(language === 'es' ? 'en' : 'es');
  }, [language, setLanguage]);

  const t = useCallback(
    (key: string, vars?: TranslationVars) => translate(language, key, vars),
    [language],
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      languagePreference,
      setLanguage,
      resetToAutoLanguage,
      toggleLanguage,
      t,
    }),
    [language, languagePreference, setLanguage, resetToAutoLanguage, toggleLanguage, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside <I18nProvider>');
  }
  return ctx;
}
