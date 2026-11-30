import { describe, expect, it } from 'vitest';

import { GEOMETRY, type Geometry } from '../ui/layout';
import {
  ROW_BUDGETS,
  checkCatalogs,
  formatViolation,
  report,
  type RowBudget,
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

describe('row budgets', () => {
  /**
   * Two messages on one line, each inside its own field. 'menu.column.ref'
   * and 'menu.column.state' are real ids; the box is the point.
   */
  const FIELD: MessageConstraint = { mode: 'verbatim', maxCols: 30 };
  const BAR: RowBudget = {
    name: 'footer.bar',
    keys: ['menu.column.ref', 'menu.column.state'],
    gap: 1,
    maxCols: 40,
  };

  function checkRow(
    left: string,
    right: string,
    budget: RowBudget = BAR,
  ): Violation[] {
    return checkCatalogs({
      catalogs: {
        fr: { 'menu.column.ref': left, 'menu.column.state': right },
        en: {},
      },
      schema: { 'menu.column.ref': FIELD, 'menu.column.state': FIELD },
      ids: ['menu.column.ref', 'menu.column.state'],
      locales: ['fr'],
      rowBudgets: [budget],
    });
  }

  it('lets two messages that fit their fields and the row through', () => {
    // 20 + 1 + 19 = 40: exactly the row.
    expect(checkRow('A'.repeat(20), 'B'.repeat(19))).toEqual([]);
  });

  it('reports two messages that each fit their field but not one row', () => {
    // 22 + 1 + 20 = 43. Each is under its own 30-column field.
    const violations = checkRow('A'.repeat(22), 'B'.repeat(20));

    expect(violations).toHaveLength(1);
    expect(violations[0]).toMatchObject({ kind: 'row', locale: 'fr' });
    expect(formatViolation(violations[0]!)).toBe(
      'fr Row "footer.bar" width 43 exceeds 40 cols ' +
        `(menu.column.ref 22 + menu.column.state 20 + gaps 1)`,
    );
  });

  it('folds before it measures, as the printer does', () => {
    // `Œ` is one character in the catalog and two on the page.
    const violations = checkRow('Œ'.repeat(11), 'B'.repeat(19));

    expect(violations.map((violation) => violation.detail)).toEqual([
      expect.stringContaining('width 42 exceeds 40'),
    ]);
  });

  it('counts the fixed text around the messages and a column padded to a width', () => {
    // Chrome 2 + a cell padded to 16 + 1 + 22 = 41, though the text is 10 + 22.
    const violations = checkRow('A'.repeat(10), 'B'.repeat(22), {
      ...BAR,
      chromeCols: 2,
      pads: [16],
    });

    expect(violations.map((violation) => violation.detail)).toEqual([
      expect.stringContaining(
        'width 41 exceeds 40 cols (fixed 2 + menu.column.ref 10 (padded to 16)',
      ),
    ]);
  });

  it('measures a row only when every message on it is being measured', () => {
    // A one-id run is about that id; it must not trip a budget it half-covers.
    expect(
      checkCatalogs({
        catalogs: { fr: { 'menu.column.ref': 'A'.repeat(29) }, en: {} },
        schema: { 'menu.column.ref': FIELD },
        ids: ['menu.column.ref'],
        locales: ['fr'],
        rowBudgets: [BAR],
      }),
    ).toEqual([]);
  });

  it('names the locale of each overflowing row', () => {
    const violations = checkCatalogs({
      catalogs: {
        fr: { 'menu.column.ref': 'A'.repeat(10), 'menu.column.state': 'B' },
        en: {
          'menu.column.ref': 'A'.repeat(22),
          'menu.column.state': 'B'.repeat(20),
        },
      },
      schema: { 'menu.column.ref': FIELD, 'menu.column.state': FIELD },
      ids: ['menu.column.ref', 'menu.column.state'],
      locales: ['fr', 'en'],
      rowBudgets: [BAR],
    });

    expect(violations.map((violation) => violation.locale)).toEqual(['en']);
    expect(report(violations)).toContain('[en]');
  });

  it('is wired to the shipped catalogs: every shipped budget is measured', () => {
    // A checker that quietly skipped every row would pass the gate forever.
    // Shrink each shipped row to a single column and every one must complain,
    // in both languages.
    const squeezed = ROW_BUDGETS.map((budget) => ({ ...budget, maxCols: 1 }));
    const violations = checkCatalogs({ rowBudgets: squeezed });
    const rows = new Set(violations.map((violation) => violation.id));

    expect(ROW_BUDGETS.length).toBeGreaterThan(0);
    for (const budget of ROW_BUDGETS) {
      expect(rows, budget.name).toContain(`row:${budget.name}`);
    }
    expect(new Set(violations.map((violation) => violation.locale))).toEqual(
      new Set(['fr', 'en']),
    );
  });
});

describe('the layout the manifest is derived from', () => {
  it('reports strings that fit before as overflowing once a column moves', () => {
    // Same catalogs, same manifest code; only the menu label's starting
    // column differs. 'menu.item.case.intervention' is 32 columns in French:
    // inside the 35 it has today, outside the 27 it would have at column 12.
    expect(checkCatalogs()).toEqual([]);

    const moved: Geometry = {
      ...GEOMETRY,
      col: { ...GEOMETRY.col, MENU_LABEL: 12 },
    };
    const violations = checkCatalogs({ geometry: moved });
    const found = violations.find(
      (violation) =>
        violation.locale === 'fr' &&
        violation.id === 'menu.item.case.intervention',
    );

    expect(found).toMatchObject({ kind: 'width', row: 1, col: 28 });
    expect(formatViolation(found!)).toMatch(
      /^fr menu\.item\.case\.intervention 1:28 width — 32 columns in a 27-column field/,
    );
  });

  it('moves the row budgets with the geometry too', () => {
    // A tariff table whose left cell is padded to 30 columns cannot hold a
    // 13-column cell beside a 13-column one: 1 + 30 + 1 + 13 = 45 > 40.
    const wide: Geometry = { ...GEOMETRY, tariffPadMin: 30 };
    const messages = checkCatalogs({ geometry: wide })
      .filter((violation) => violation.kind === 'row')
      .map(formatViolation);

    expect(messages).toContain(
      'fr Row "guide.tariff.read+guide.tariff.message" width 44 exceeds 40 cols ' +
        '(fixed 1 + guide.tariff.read 13 (padded to 29) + guide.tariff.message 13 + gaps 1)',
    );
  });
});
