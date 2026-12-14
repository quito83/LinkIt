import { cookies, headers } from 'next/headers';
import {
  LANGUAGE_COOKIE_NAME,
  parseAcceptLanguageHeader,
  parseSavedLanguage,
  resolveSupportedLanguage,
} from '@/i18n/detect';
import type { Language } from '@/types/game';

export async function detectInitialServerLanguage(): Promise<Language> {
  if (process.env.CAPACITOR_STATIC === 'true') {
    return 'en';
  }
  try {
    const cookieStore = await cookies();
    const saved = parseSavedLanguage(cookieStore.get(LANGUAGE_COOKIE_NAME)?.value);
    if (saved) {
      return saved;
    }
    const headerStore = await headers();
    const acceptLanguage = headerStore.get('accept-language');
    return resolveSupportedLanguage(parseAcceptLanguageHeader(acceptLanguage));
  } catch {
    return 'en';
  }
}
