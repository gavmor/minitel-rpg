import { computed } from '@preact/signals';
import { afterEach, describe, expect, it } from 'vitest';

import fr from './fr.json';
import {
  DEFAULT_LOCALE,
  catalogs,
  formatDate,
  formatNumber,
  intl,
  locale,
  missingTranslations,
  t,
} from './index';

afterEach(() => {
  locale.value = DEFAULT_LOCALE;
});

describe('t()', () => {
  it('prints the current locale, and changes when the locale does', () => {
    expect(t('menu.bulletin')).toBe('Bulletin des prévisions');

    locale.value = 'en';

    expect(t('menu.bulletin')).toBe('Prediction bulletin');
  });

  it('subscribes whatever reads it: a computed re-runs on a locale change', () => {
    const heading = computed(() => t('service.subtitle'));
    expect(heading.value).toBe('Bureau de prévision des délits');

    locale.value = 'en';

    expect(heading.value).toBe('Bureau of Offence Prediction');
  });

  it('formats ICU placeholders in the language of the reader', () => {
    expect(t('session.minutes', { count: 1 })).toBe('1 minute de connexion');
    expect(t('session.minutes', { count: 7 })).toBe('7 minutes de connexion');
    expect(t('bulletin.count', { count: 0 })).toBe('Aucune prévision au bulletin');

    locale.value = 'en';

    expect(t('session.minutes', { count: 1 })).toBe('1 minute connected');
    expect(t('session.minutes', { count: 7 })).toBe('7 minutes connected');
    expect(t('bulletin.count', { count: 0 })).toBe('No prediction on the bulletin');
  });

  it('interpolates values', () => {
    expect(t('mailbox.quoted', { subject: 'VOL' })).toBe('Le bureau a noté : « VOL »');
  });

  it('falls back to the French string for an id a catalog has not translated yet', () => {
    const draft = catalogs.en as Record<string, string>;
    const id = 'mailbox.empty';
    const english = draft[id];
    delete draft[id];
    try {
      locale.value = 'en';
      // Prints French rather than the raw id...
      expect(t('mailbox.empty')).toBe(fr['mailbox.empty']);
      // ...and says so, so the parity suite can read the backlog.
      expect(missingTranslations()).toContain(id);
    } finally {
      draft[id] = english;
    }
  });
});

describe('the shared intl cache', () => {
  it('hands back one IntlShape per locale, rebuilt on change', () => {
    const first = intl.value;
    expect(intl.value).toBe(first);

    locale.value = 'en';
    const english = intl.value;
    expect(english).not.toBe(first);
    expect(english.locale).toBe('en');
    expect(english.defaultLocale).toBe('fr');
  });

  it('keeps formatters alive across a round trip, so a switch is not a rebuild', () => {
    const before = intl.value.formatters.getNumberFormat('fr');

    locale.value = 'en';
    intl.value.formatNumber(1);
    locale.value = 'fr';

    // The same Intl.NumberFormat object: one module-scope createIntlCache()
    // is passed into every createIntl call.
    expect(intl.value.formatters.getNumberFormat('fr')).toBe(before);
  });
});

describe('formatDate and formatNumber', () => {
  const bastille = new Date(Date.UTC(1983, 6, 14, 12));

  it('follow the locale', () => {
    const french = formatDate(bastille, { dateStyle: 'long', timeZone: 'UTC' });
    expect(french).toContain('1983');
    expect(french.toLowerCase()).toContain('juillet');

    locale.value = 'en';

    const english = formatDate(bastille, { dateStyle: 'long', timeZone: 'UTC' });
    expect(english).toContain('1983');
    expect(english.toLowerCase()).toContain('july');
    expect(english).not.toBe(french);
  });

  it('groups numbers the way each language does', () => {
    const french = formatNumber(1234567.5);
    locale.value = 'en';
    const english = formatNumber(1234567.5);

    expect(english).toBe('1,234,567.5');
    expect(french).not.toBe(english);
    // French decimals are a comma, whatever the group separator turns out to be.
    expect(french).toContain(',5');
  });
});

/**
 * Pinned facts for the render boundary (src/ui/format.ts): what the catalogs
 * and the formatters actually emit, so the folding table is written against
 * measurements rather than guesses. Nothing here folds anything — folding is
 * the printer's job, and it happens before wrapping.
 */
describe('what reaches the render boundary', () => {
  const ASCII = /^[\x20-\x7E]*$/;

  it('is UTF-8 out of the catalogs: accents, guillemets, curly apostrophes', () => {
    expect(t('service.title')).toBe('3615 PRÉCOG');
    expect(t('menu.journal')).toContain('\u2019'); // curly apostrophe
    expect(t('mailbox.quoted', { subject: 'X' })).toContain('\u00ab'); // guillemets
    expect(ASCII.test(t('service.title'))).toBe(false);
  });

  it('is UTF-8 out of Intl too: French grouping is not a plain space', () => {
    const grouped = formatNumber(1234567);
    expect(ASCII.test(grouped)).toBe(false);
    // U+202F narrow no-break space on current ICU, U+00A0 on older ones.
    expect(/[\u202f\u00a0]/.test(grouped)).toBe(true);
  });

  it('leaves the folding to the printer: t() never upper-cases or strips accents', () => {
    expect(t('bulletin.empty')).toBe('Aucune prévision publiée.');
    expect(t('bulletin.empty')).not.toBe(t('bulletin.empty').toUpperCase());
  });
});
