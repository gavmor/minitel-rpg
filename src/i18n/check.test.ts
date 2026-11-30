import { describe, expect, it } from 'vitest';

import {
  checkCatalogs,
  formatViolation,
  report,
  type Violation,
} from './check';
import type { MessageId } from './index';
import type { MessageConstraint } from './schema';

/**
 * The width suite the manifest promised (`schema.test.ts:18` defers to it).
 *
 * Two halves. The first is the gate: the catalogs we actually ship, measured
 * through the real render boundary, must produce nothing. The second proves
 * the gate can fail — a checker that silently returns `[]` would pass the
 * first half forever — by putting a deliberately broken catalog through the
 * same function and reading back the locale, id, row and column.
 */

/** A synthetic run: one id, one or two locales, a box of our choosing. */
function check(
  id: MessageId,
  message: string,
  constraint: MessageConstraint,
  locales: readonly string[] = ['fr'],
): Violation[] {
  return checkCatalogs({
    catalogs: { fr: { [id]: message }, en: {} },
    schema: { [id]: constraint },
    ids: [id],
    locales,
  });
}

describe('the shipped catalogs', () => {
  it('fit every box the manifest gives them, in every locale', () => {
    expect(report(checkCatalogs())).toBe('i18n OK (fr, en)');
  });

  it('renders a select once per locale code, not once per sample', () => {
    // `control.language.name` is longest under `fr` in the French catalog
    // (FRANCAIS, 8) and under `en` in the English one (ENGLISH, 7); the single
    // sample in the manifest names only one of them. Six columns is under all
    // of FRANCAIS, ANGLAIS and ENGLISH but over nothing in FRENCH (6), so a
    // check that honoured the sample alone would find one violation where
    // every branch together finds three.
    const violations = checkCatalogs({
      ids: ['control.language.name'],
      schema: {
        'control.language.name': {
          mode: 'verbatim',
          maxCols: 6,
          sampleValues: { code: 'fr' },
        },
      },
    });

    expect(violations.map(formatViolation)).toHaveLength(3);
    expect(violations.filter((v) => v.locale === 'fr')).toHaveLength(2);
  });
});

describe('a broken catalog', () => {
  it('names the character the printer cannot print, and where it sits', () => {
    // Cyrillic Ж: no FOLD_MAP entry, and no combining mark to strip, so it
    // survives folding and would reach the screen as a tofu box.
    const [violation, ...rest] = check('header.tag.error', 'ERREUR Ж', {
      mode: 'verbatim',
      maxCols: 9,
    });

    expect(rest).toEqual([]);
    expect(violation.kind).toBe('character');
    expect(violation.row).toBe(1);
    expect(violation.col).toBe(8);
    expect(formatViolation(violation)).toContain('fr header.tag.error 1:8');
    expect(formatViolation(violation)).toContain('U+0416');
  });

  it('names the columns a too-wide row loses', () => {
    const [violation, ...rest] = check(
      'header.tag.error',
      'REFERENCE INCONNUE',
      {
        mode: 'verbatim',
        maxCols: 9,
      },
    );

    expect(rest).toEqual([]);
    expect(violation.kind).toBe('width');
    expect(formatViolation(violation)).toContain('fr header.tag.error 1:10');
    expect(formatViolation(violation)).toContain(
      '18 columns in a 9-column field',
    );
    // What prints is what `verbatim()` would print, and the rest is named.
    expect(formatViolation(violation)).toContain('"REFERENCE" prints');
    expect(formatViolation(violation)).toContain('" INCONNUE" is lost');
  });

  it('names the row a too-tall block would land on', () => {
    const words = Array.from({ length: 50 }, () => 'MOT').join(' ');
    const [violation, ...rest] = check('prose.index.notice', words, {
      mode: 'wrap',
      maxCols: 39,
      maxLines: 4,
    });

    expect(rest).toEqual([]);
    expect(violation.kind).toBe('height');
    expect(formatViolation(violation)).toContain('fr prose.index.notice 5:1');
    expect(formatViolation(violation)).toContain('5 rows in a 4-row block');
  });

  it('fails on ICU a formatter would silently swallow', () => {
    const [violation, ...rest] = check(
      'row.index.journalCount',
      '{count, plural, one {# ligne}',
      {
        mode: 'verbatim',
        maxCols: 39,
        sampleValues: { count: 1 },
      },
    );

    expect(rest).toEqual([]);
    expect(violation.kind).toBe('icu');
    expect(formatViolation(violation)).toContain(
      'fr row.index.journalCount 1:',
    );
    expect(formatViolation(violation)).toContain('invalid ICU');
  });

  it('fails on a plural that has lost a branch', () => {
    // `formatjs verify --structural-equality` passes this; the parser does not.
    const [violation, ...rest] = check(
      'row.index.journalCount',
      '{count, plural, one {# ligne}}',
      {
        mode: 'verbatim',
        maxCols: 39,
        sampleValues: { count: 9999 },
      },
    );

    expect(rest).toEqual([]);
    expect(violation.kind).toBe('icu');
    expect(formatViolation(violation)).toContain('MISSING_OTHER_CLAUSE');
  });

  it('measures the French text an untranslated English id falls back to', () => {
    // `t()` prints the base catalog when a locale has not translated an id
    // (`src/i18n/index.ts:57`), so the same bad row reaches both screens.
    const violations = check(
      'header.tag.error',
      'REFERENCE INCONNUE',
      {
        mode: 'verbatim',
        maxCols: 9,
      },
      ['fr', 'en'],
    );

    expect(violations.map((violation) => violation.locale)).toEqual([
      'fr',
      'en',
    ]);
  });

  it('leaves the off-grid switcher alone', () => {
    // A DOM control under the screen: never folded, never given a column
    // budget. Only its ICU has to hold up.
    expect(
      check('control.language', 'Langue ★ étendue sur beaucoup de colonnes', {
        mode: 'verbatim',
        maxCols: 9,
        offGrid: true,
      }),
    ).toEqual([]);
  });

  it('reports every violation, not the first', () => {
    const violations = checkCatalogs({
      catalogs: {
        fr: {
          'header.tag.error': 'ERREUR Ж',
          'row.case.unknownRef': '{ref, plural, one {#}}',
        },
        en: {},
      },
      schema: { 'header.tag.error': { mode: 'verbatim', maxCols: 9 } },
      ids: ['header.tag.error', 'row.case.unknownRef'],
      locales: ['fr'],
    });

    expect(violations.map((violation) => violation.kind)).toEqual([
      'character',
      'icu',
    ]);
    expect(report(violations)).toContain('i18n: 2 violations in fr.');
    expect(report(violations)).toContain('[fr]');
  });
});
