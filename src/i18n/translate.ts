import type { Language } from '@/types/game';
import { en, type TranslationDictionary } from './en';
import { es } from './es';

const DICTIONARIES: Record<Language, TranslationDictionary> = {
  en,
  es,
};

export type TranslationVars = Record<string, string | number>;

function resolveNestedKey(obj: Record<string, unknown>, path: string): string | undefined {
  const parts = path.split('.');
  let current: unknown = obj;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof current === 'string' ? current : undefined;
}

export function translate(
  language: Language,
  key: string,
  vars?: TranslationVars,
): string {
  const dict = DICTIONARIES[language] ?? DICTIONARIES.en;
  let template =
    resolveNestedKey(dict as unknown as Record<string, unknown>, key) ??
    resolveNestedKey(DICTIONARIES.en as unknown as Record<string, unknown>, key) ??
    key;

  if (vars) {
    for (const [varKey, value] of Object.entries(vars)) {
      template = template.replaceAll(`{{${varKey}}}`, String(value));
    }
  }

  return template;
}
