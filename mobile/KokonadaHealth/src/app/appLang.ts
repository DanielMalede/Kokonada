// The language the app speaks now, for what is written outside the screens (the readable page of the export). The store has
// the same rule (langOf in src/state/v3/appStore.ts); src/app/__tests__/appLang.test.ts holds the two together.
import type { Lang } from '../i18n/v3/t';
import { LANG_KEY, type AppServices } from '../state/v3/appStore';

export function appLang(s: Pick<AppServices, 'local' | 'systemLang'>): Lang {
  const chosen = s.local?.getItem(LANG_KEY);
  if (chosen === 'he' || chosen === 'en') return chosen;
  const phone = s.systemLang?.();
  return !phone || /^(he|iw)([_-]|\b)/i.test(phone) ? 'he' : 'en';
}
