import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  DEFAULT_LOCALE,
  LOCALE_KEY,
  LOCALES,
  clearLocaleParam,
  initialLocale,
  locale,
  localeOverride,
  navigatorLocale,
  normalizeLocale,
  setLocale,
  storedLocale,
} from './locale';

afterEach(() => {
  // Unstub first: some tests replace localStorage or document with a thing
  // that is missing or throws.
  vi.unstubAllGlobals();
  localStorage.clear();
  history.replaceState(null, '', '/');
  locale.value = DEFAULT_LOCALE;
});

/** A storage that refuses, the way Safari's private mode does. */
function brokenStorage() {
  vi.stubGlobal('localStorage', {
    getItem() {
      throw new Error('private mode');
    },
    setItem() {
      throw new Error('private mode');
    },
  });
}

describe('reading a locale from the outside world', () => {
  it('tolerates the shape and is strict about the result', () => {
    expect(normalizeLocale('fr')).toBe('fr');
    expect(normalizeLocale(' EN ')).toBe('en');
    // A region subtag is still that language.
    expect(normalizeLocale('en-US')).toBe('en');
    expect(normalizeLocale('fr_CA')).toBe('fr');
    // Anything we do not ship is nothing, so it can never reach createIntl.
    expect(normalizeLocale('de')).toBe(null);
    expect(normalizeLocale('')).toBe(null);
    expect(normalizeLocale('../etc/passwd')).toBe(null);
    expect(normalizeLocale(null)).toBe(null);
    expect(normalizeLocale(undefined)).toBe(null);
  });

  it('reads ?lang=, and says nothing when the URL says nothing', () => {
    expect(localeOverride('')).toBe(null);
    expect(localeOverride('?lang=en')).toBe('en');
    expect(localeOverride('?baud=off&lang=EN-us')).toBe('en');
    expect(localeOverride('?lang=klingon')).toBe(null);
  });
});

describe('what the terminal boots in', () => {
  it('respects navigator.language / navigator.languages when nothing else is set', () => {
    vi.stubGlobal('navigator', { language: 'en-US', languages: ['en-US'] });
    expect(navigatorLocale()).toBe('en');
    expect(initialLocale('')).toBe('en');

    // Picks the first shipped locale from navigator.languages.
    vi.stubGlobal('navigator', {
      language: 'de-DE',
      languages: ['de-DE', 'en-GB', 'fr-FR'],
    });
    expect(navigatorLocale()).toBe('en');
    expect(initialLocale('')).toBe('en');

    // Falls back to navigator.language when navigator.languages is absent.
    vi.stubGlobal('navigator', { language: 'fr-CA' });
    expect(navigatorLocale()).toBe('fr');
    expect(initialLocale('')).toBe('fr');
  });

  it('falls back to French when navigator has no shipped language or is absent', () => {
    vi.stubGlobal('navigator', { language: 'de-DE', languages: ['de-DE', 'ja'] });
    expect(navigatorLocale()).toBe(null);
    expect(initialLocale('')).toBe('fr');

    vi.stubGlobal('navigator', undefined);
    expect(navigatorLocale()).toBe(null);
    expect(initialLocale('')).toBe('fr');
    expect(DEFAULT_LOCALE).toBe('fr');
  });

  it('prefers ?lang= over localStorage, localStorage over navigator, and navigator over French', () => {
    vi.stubGlobal('navigator', { language: 'en-US', languages: ['en-US'] });
    expect(initialLocale('')).toBe('en');

    // Stored setting wins over navigator.language.
    localStorage.setItem(LOCALE_KEY, 'fr');
    expect(initialLocale('')).toBe('fr');
    expect(storedLocale()).toBe('fr');

    // The URL is a deliberate, temporary override: it wins over stored and navigator.
    expect(initialLocale('?lang=en')).toBe('en');

    localStorage.setItem(LOCALE_KEY, 'en');
    expect(initialLocale('?lang=fr')).toBe('fr');
  });

  it('falls back through navigator to French on a stored or linked value it does not ship', () => {
    vi.stubGlobal('navigator', { language: 'de-DE', languages: ['de-DE'] });
    localStorage.setItem(LOCALE_KEY, 'de');
    expect(storedLocale()).toBe(null);
    expect(initialLocale('')).toBe('fr');
    expect(initialLocale('?lang=de')).toBe('fr');
    // And an unknown value handed to the switcher lands on French too.
    expect(setLocale('de')).toBe('fr');
    expect(locale.value).toBe('fr');
  });

  it('does not throw when storage refuses, and still falls back to navigator or French', () => {
    brokenStorage();
    vi.stubGlobal('navigator', { language: 'de-DE', languages: ['de-DE'] });
    expect(storedLocale()).toBe(null);
    expect(() => initialLocale('')).not.toThrow();
    expect(initialLocale('')).toBe('fr');
    // And a switch still holds for the session even though it cannot persist.
    expect(() => setLocale('en')).not.toThrow();
    expect(locale.value).toBe('en');
  });
});

describe('switching language', () => {
  it('remembers the choice', () => {
    setLocale('en');
    expect(locale.value).toBe('en');
    expect(localStorage.getItem(LOCALE_KEY)).toBe('en');
  });

  it('clears ?lang= so a reload keeps the choice instead of the link', () => {
    history.replaceState(null, '', '/minitel-rpg/?lang=en&baud=off#page');
    expect(initialLocale(location.search)).toBe('en');

    setLocale('fr');

    expect(location.search).toBe('?baud=off');
    expect(new URLSearchParams(location.search).has('lang')).toBe(false);
    // Everything else about the address survives.
    expect(location.pathname).toBe('/minitel-rpg/');
    expect(location.hash).toBe('#page');
    // A reload now reads the stored choice.
    expect(initialLocale(location.search)).toBe('fr');
  });

  it('leaves an address without ?lang= alone', () => {
    history.replaceState(null, '', '/minitel-rpg/?baud=4800');
    setLocale('en');
    expect(location.search).toBe('?baud=4800');
    expect(() => clearLocaleParam()).not.toThrow();
  });
});

describe('<html lang>', () => {
  it('follows the locale signal on every change, however it is written', () => {
    expect(document.documentElement.lang).toBe('fr');

    setLocale('en');
    expect(document.documentElement.lang).toBe('en');

    // Written directly — the effect is on the signal, not inside setLocale.
    locale.value = 'fr';
    expect(document.documentElement.lang).toBe('fr');
  });

  it('does not throw where there is no document', () => {
    vi.stubGlobal('document', undefined);
    expect(() => {
      locale.value = 'en';
    }).not.toThrow();
    expect(locale.value).toBe('en');
  });

  it('does not throw where there is no location or history', () => {
    vi.stubGlobal('location', undefined);
    vi.stubGlobal('history', undefined);
    expect(() => clearLocaleParam()).not.toThrow();
    expect(() => initialLocale()).not.toThrow();
  });
});

describe('the shipped locales', () => {
  it('start with the base the service speaks', () => {
    expect(LOCALES[0]).toBe(DEFAULT_LOCALE);
    expect([...LOCALES]).toEqual(['fr', 'en']);
  });
});
