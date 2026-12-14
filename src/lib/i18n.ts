/**
 * Student interface language. An English-language center (features.english_ui, set by the
 * super admin) shows its students every menu and screen in English; everyone else sees Uzbek.
 * Strings are written in Uzbek and looked up in EN; a missing entry falls back to the Uzbek text.
 * The root layout remounts the screens when the language changes, so a plain t() call is enough.
 */
import { useSyncExternalStore } from 'react';
import { EN } from './i18n-en';

export type Lang = 'uz' | 'en';

let lang: Lang = 'uz';
const subs = new Set<() => void>();

export function setLang(l: Lang) {
  if (l === lang) return;
  lang = l;
  // Tell subscribers after the render that set it has finished.
  setTimeout(() => subs.forEach((f) => f()), 0);
}
export const getLang = () => lang;
export const isEn = () => lang === 'en';

/** "{n} ta dars" with { n: 3 } → "3 ta dars" (or the English entry, filled the same way). */
export function t(s: string, vars?: Record<string, string | number>): string {
  let out = lang === 'en' ? EN[s] ?? s : s;
  if (vars) for (const k in vars) out = out.split(`{${k}}`).join(String(vars[k]));
  return out;
}

/** The current language; re-renders the caller when it changes. */
export function useLang(): Lang {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => lang,
    () => lang,
  );
}
