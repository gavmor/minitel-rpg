import { computed } from '@preact/signals';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import fr from './fr.json';
import {
  catalogs,
  DEFAULT_LOCALE,
  intl,
  locale,
  missingTranslations,
  t,
  text,
} from './index';

beforeEach(() => {
  locale.value = DEFAULT_LOCALE;
});
afterEach(() => {
  locale.value = DEFAULT_LOCALE;
});

describe('t()', () => {
  it('prints the current locale, and changes when the locale does', () => {
    expect(t('menu.item.index.bulletin')).toBe('Bulletin des prévisions');

    locale.value = 'en';

    expect(t('menu.item.index.bulletin')).toBe('Prediction bulletin');
  });

  it('subscribes whatever reads it: a computed re-runs on a locale change', () => {
    const heading = computed(() => t('row.index.subtitle'));
    expect(heading.value).toBe('Bureau de prévision des délits');

    locale.value = 'en';

    expect(heading.value).toBe('Bureau of Offence Prediction');
  });

  it('formats ICU placeholders in the language of the reader', () => {
    expect(t('row.index.journalCount', { count: 1 })).toBe(
      'Journal d’accès\u202f: 1 ligne',
    );
    expect(t('row.index.journalCount', { count: 7 })).toBe(
      'Journal d’accès\u202f: 7 lignes',
    );
    // `=0` is an exact case, not a plural category: French has no `zero`.
    expect(t('row.index.bulletinCount', { count: 0 })).toBe(
      'Dossiers au bulletin\u202f: aucun',
    );

    locale.value = 'en';

    expect(t('row.index.journalCount', { count: 1 })).toBe(
      'Access log: 1 entry',
    );
    expect(t('row.index.journalCount', { count: 7 })).toBe(
      'Access log: 7 entries',
    );
    expect(t('row.index.bulletinCount', { count: 0 })).toBe(
      'Files on the bulletin: none',
    );
  });

  it('interpolates values', () => {
    expect(t('log.consulte', { actor: 'DURAND' })).toBe('Consulté par DURAND');
  });

  it('falls back to the French string for an id a catalog has not translated yet', () => {
    const draft = catalogs.en as Record<string, string>;
    const id = 'row.mailbox.empty';
    const english = draft[id];
    delete draft[id];
    try {
      locale.value = 'en';
      // Prints French rather than the raw id...
      expect(t('row.mailbox.empty')).toBe(fr['row.mailbox.empty']);
      // ...and says so, so the parity suite can read the backlog.
      expect(missingTranslations()).toContain(id);
    } finally {
      draft[id] = english;
    }
  });
});

/**
 * `text()` is what the game core's stored references go through: the core
 * holds `{ id, values }` and never a sentence, so a log line written in
 * French prints in English the moment the reader switches.
 */
describe('text()', () => {
  it('prints a stored reference in the current language', () => {
    const logged = { id: 'log.consulte', values: { actor: 'DURAND' } } as const;
    expect(text(logged)).toBe('Consulté par DURAND');

    locale.value = 'en';

    expect(text(logged)).toBe('Consulted by DURAND');
  });

  it('prints a nested reference before the frame that holds it', () => {
    // What src/ui/status.ts builds for `CORRECTION DEPOSEE  -6 MN`: the frame
    // and the deed are each a message, so neither is glued together in French
    // word order.
    const charged = {
      id: 'status.charged',
      values: {
        what: { id: 'status.done.correction' },
        amount: { id: 'unit.minutes', values: { count: 6 } },
      },
    } as const;
    expect(text(charged)).toBe('Correction déposée  -6 mn');

    locale.value = 'en';

    expect(text(charged)).toBe('Correction filed  -6 min');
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

describe('formatDate and formatNumber through intl', () => {
  const bastille = new Date(Date.UTC(1983, 6, 14, 12));

  it('follow the locale', () => {
    const french = intl.value.formatDate(bastille, {
      dateStyle: 'long',
      timeZone: 'UTC',
    });
    expect(french).toContain('1983');
    expect(french.toLowerCase()).toContain('juillet');

    locale.value = 'en';

    const english = intl.value.formatDate(bastille, {
      dateStyle: 'long',
      timeZone: 'UTC',
    });
    expect(english).toContain('1983');
    expect(english.toLowerCase()).toContain('july');
    expect(english).not.toBe(french);
  });

  it('groups numbers the way each language does', () => {
    const french = intl.value.formatNumber(1234567.5);
    locale.value = 'en';
    const english = intl.value.formatNumber(1234567.5);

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
    expect(t('title.service')).toBe('3615 PRÉCOG');
    expect(t('menu.item.index.journal')).toContain('\u2019'); // curly apostrophe
    expect(t('prose.annulation.confirm')).toContain('\u2019');
    expect(t('control.language.aria', { code: 'fr' })).toContain('\u2019');
    expect(ASCII.test(t('title.service'))).toBe(false);
  });

  it('is UTF-8 out of Intl too: French grouping is not a plain space', () => {
    const grouped = intl.value.formatNumber(1234567);
    expect(ASCII.test(grouped)).toBe(false);
    // U+202F narrow no-break space on current ICU, U+00A0 on older ones.
    expect(/[\u202f\u00a0]/.test(grouped)).toBe(true);
  });

  it('leaves the folding to the printer: t() never upper-cases or strips accents', () => {
    expect(t('row.bulletin.empty')).toBe('Aucune prévision publiée.');
    expect(t('row.bulletin.empty')).not.toBe(
      t('row.bulletin.empty').toUpperCase(),
    );
  });
});
