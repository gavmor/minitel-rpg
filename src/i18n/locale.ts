/**
 * Which language the terminal speaks.
 *
 * A setting of the terminal, like the baud rate in `src/ui/display.ts`, and
 * persisted the same way: `localStorage`, with a `?lang=` override for a
 * single visit.
 *
 * Priority at boot, highest first:
 *   1. `?lang=` in the URL (a deliberate, temporary override)
 *   2. the stored setting (what the switcher last wrote)
 *   3. the browser's preferred language (`navigator.languages` / `navigator.language`)
 *   4. `fr` — the service's base catalog when nothing else matches
 *
 * Once the reader uses the switcher, `setLocale` writes the choice to storage
 * *and strips `?lang=` from the address bar*, so a reload keeps their last
 * choice instead of snapping back to whatever the link said.
 *
 * Everything here is written for a headless run too: Node has no `document`,
 * Safari's private mode throws from `localStorage`, and neither may take the
 * terminal down.
 */
import { effect, signal } from '@preact/signals';

/** The locales that ship with the service. The first is the base. */
export const LOCALES = ['fr', 'en'] as const;

export type Locale = (typeof LOCALES)[number];

/** The service's own language: what it boots in, and the catalog others fall back to. */
export const DEFAULT_LOCALE: Locale = 'fr';

/** localStorage key, in the same `precog.` namespace as the baud setting. */
export const LOCALE_KEY = 'precog.locale';

/** The URL parameter that overrides the stored setting for one visit. */
export const LOCALE_PARAM = 'lang';

/**
 * A shipped locale, or null.
 *
 * Tolerant about shape — ` EN-us ` is English — and strict about the result:
 * anything not on the list is null, so an unknown tag can never reach
 * `createIntl` and leave us formatting against a catalog that does not exist.
 */
export function normalizeLocale(
  value: string | null | undefined,
): Locale | null {
  if (typeof value !== 'string') return null;
  const tag = value.trim().toLowerCase().split(/[-_]/)[0];
  return (LOCALES as readonly string[]).includes(tag) ? (tag as Locale) : null;
}

/** The locale the URL asks for, or null when it asks for nothing usable. */
export function localeOverride(search: string): Locale | null {
  return normalizeLocale(new URLSearchParams(search).get(LOCALE_PARAM));
}

/**
 * The stored setting, or null when it was never set — or when storage throws,
 * which it does in Safari's private mode and under strict privacy settings.
 */
export function storedLocale(): Locale | null {
  try {
    return normalizeLocale(localStorage.getItem(LOCALE_KEY));
  } catch {
    /* istanbul ignore next -- `localStorage` throws only when the browser refuses storage (Safari private mode, blocked cookies), a state neither Playwright project can put Chromium or Pixel 7 into. */
    return null;
  }
}

/** Remember the choice for the next visit; a refusal from storage is not fatal. */
export function storeLocale(next: Locale): void {
  try {
    localStorage.setItem(LOCALE_KEY, next);
  } catch {
    // Private mode: the setting still holds for this session.
  }
}

/**
 * The browser's preferred shipped locale, or null when headless or when none
 * of the browser's languages match a shipped catalog.
 */
export function navigatorLocale(): Locale | null {
  if (typeof navigator === 'undefined') return null;
  if (Array.isArray(navigator.languages)) {
    for (const candidate of navigator.languages) {
      const match = normalizeLocale(candidate);
      if (match) return match;
    }
  }
  return normalizeLocale(navigator.language);
}

/** What the terminal should boot in. */
export function initialLocale(search = currentSearch()): Locale {
  return (
    localeOverride(search) ??
    storedLocale() ??
    navigatorLocale() ??
    DEFAULT_LOCALE
  );
}

function currentSearch(): string {
  return typeof location === 'undefined' ? '' : location.search;
}

/**
 * Drop `?lang=` from the address bar, keeping every other parameter (`?baud=`
 * in particular) and the hash. Called when the reader picks a language for
 * themselves: from then on the stored setting is what they meant.
 */
export function clearLocaleParam(): void {
  if (typeof location === 'undefined' || typeof history === 'undefined') return;
  if (typeof history.replaceState !== 'function') return;
  const params = new URLSearchParams(location.search);
  if (!params.has(LOCALE_PARAM)) return;
  params.delete(LOCALE_PARAM);
  const query = params.toString();
  history.replaceState(
    history.state,
    '',
    `${location.pathname}${query ? `?${query}` : ''}${location.hash}`,
  );
}

/**
 * The live locale. Read it inside a signal, a computed or a component and that
 * consumer re-runs when the language changes.
 */
export const locale = signal<Locale>(initialLocale());

/**
 * Switch language the way the switcher does: remember it, and stop the URL
 * from overriding it on the next load.
 *
 * Unknown values fall back to `fr` rather than throwing — a bad value in a
 * shared link should give a French terminal, not a broken one.
 */
export function setLocale(next: string): Locale {
  const resolved = normalizeLocale(next) ?? DEFAULT_LOCALE;
  locale.value = resolved;
  storeLocale(resolved);
  clearLocaleParam();
  return resolved;
}

/**
 * Keep `<html lang>` honest — assistive technology picks its voice from it,
 * and the catalogs are not the only thing that changes language.
 *
 * A module-scope effect rather than a line inside `setLocale`, so it holds for
 * anything that writes `locale.value` directly (a test, a future deep link).
 */
export const syncDocumentLang = effect(() => {
  const tag = locale.value;
  /* istanbul ignore if -- `document` is absent only in the Node runtime that `pnpm run check:i18n` loads this module from, never in a browser. */
  if (typeof document === 'undefined') return;
  document.documentElement.lang = tag;
});
