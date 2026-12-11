import en from './en.json';
import hi from './hi.json';
import { LanguageCode } from '../types';
import { useAppState } from '../lib/AppContext';

type NestedDict = Record<string, unknown>;

const DICTIONARIES: Record<LanguageCode, NestedDict> = {
  en: en as NestedDict,
  hi: hi as NestedDict,
};

function lookupKey(dict: NestedDict, key: string): string | undefined {
  const parts = key.split('.');
  let cur: unknown = dict;
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof cur === 'string' && cur.trim().length > 0 ? cur : undefined;
}

/**
 * Translate a dot-separated key with English fallback.
 * Guarantees a non-empty string if present in en.json, or returns the key itself.
 */
export function translate(
  language: LanguageCode,
  key: string,
  vars?: Record<string, string | number>
): string {
  const raw =
    lookupKey(DICTIONARIES[language] ?? DICTIONARIES.en, key) ??
    lookupKey(DICTIONARIES.en, key) ??
    key;

  if (!vars) return raw;
  return Object.entries(vars).reduce(
    (acc, [k, v]) => acc.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), String(v)),
    raw
  );
}

export function useTranslation() {
  const { language, setLanguage } = useAppState();
  const t = (key: string, vars?: Record<string, string | number>) =>
    translate(language, key, vars);
  return { t, language, setLanguage };
}
