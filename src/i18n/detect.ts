import type { Language } from '@/types/game';

export const LANGUAGE_STORAGE_KEY = 'linkit_lang';
export const LANGUAGE_COOKIE_NAME = 'linkit_lang';

/**
 * Validates an explicit saved language preference (`'es'` or `'en'`).
 */
export function parseSavedLanguage(value: string | null | undefined): Language | null {
  const normalized = value?.trim().toLowerCase();
  if (normalized === 'es' || normalized === 'en') {
    return normalized;
  }
  return null;
}

/**
 * Parses an HTTP `Accept-Language` header into a quality-sorted list of language tags.
 */
export function parseAcceptLanguageHeader(header: string | null | undefined): string[] {
  if (!header || !header.trim()) {
    return [];
  }

  return header
    .split(',')
    .map((part, index) => {
      const segments = part.trim().split(';');
      const tag = segments[0]?.trim() ?? '';
      let q = 1;
      for (let i = 1; i < segments.length; i += 1) {
        const match = segments[i]?.trim().match(/^q\s*=\s*([0-9.]+)$/i);
        if (match) {
          const parsed = Number.parseFloat(match[1]);
          if (Number.isFinite(parsed)) {
            q = Math.max(0, Math.min(1, parsed));
          }
        }
      }
      return { tag, q, index };
    })
    .filter((entry) => Boolean(entry.tag) && entry.tag !== '*' && entry.q > 0)
    .sort((a, b) => (b.q !== a.q ? b.q - a.q : a.index - b.index))
    .map((entry) => entry.tag);
}

/**
 * Picks `'es'` or `'en'` from ordered language tag candidates, defaulting to `'en'`.
 */
export function resolveSupportedLanguage(
  candidates: readonly (string | null | undefined)[],
): Language {
  for (const raw of candidates) {
    if (!raw) continue;
    const primary = raw.trim().toLowerCase().replace(/_/g, '-').split('-')[0];
    if (primary === 'es') return 'es';
    if (primary === 'en') return 'en';
  }
  return 'en';
}

/**
 * Detects the preferred browser/device language (`'es'` or `'en'`, defaulting to `'en'`).
 */
export function detectBrowserLanguage(): Language {
  if (typeof window === 'undefined') {
    return 'en';
  }

  const candidates: string[] = [];
  const nav = window.navigator;

  if (nav) {
    if (Array.isArray(nav.languages)) {
      for (const lang of nav.languages) {
        if (typeof lang === 'string' && lang.trim()) {
          candidates.push(lang);
        }
      }
    }
    if (typeof nav.language === 'string' && nav.language.trim()) {
      candidates.push(nav.language);
    }
  }

  if (typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
    try {
      const intlLocale = Intl.DateTimeFormat().resolvedOptions().locale;
      if (intlLocale && intlLocale.trim()) {
        candidates.push(intlLocale);
      }
    } catch {
      // Ignore Intl errors in restricted environments
    }
  }

  return resolveSupportedLanguage(candidates);
}
