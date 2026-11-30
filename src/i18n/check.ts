/**
 * Does every message still fit on the screen?
 *
 * `schema.ts` says where each message has to fit; `format.ts` is what the
 * printer does to it on the way there. This file puts the two together and
 * answers the only question that matters before a release: in every shipped
 * locale, after ICU formatting with the worst value a placeholder can hold and
 * after folding, does any row fall off the 40-column page or carry a character
 * the teleprinter cannot print?
 *
 * Four things are deliberate:
 *
 * 1. **It renders through the real helpers.** `prose()` and `verbatim()`
 *    (`src/ui/format.ts:205`, `:217`) are what the pages call, so the check
 *    measures the same pipeline the screen gets — fold first, measure after.
 *    There is no second folding table here, and there must never be one.
 * 2. **Width is measured on the *folded source*, not on the helper's output.**
 *    Both helpers end in a cut: `verbatim()` passes through `fit()` and
 *    `wrap()` hard-breaks an over-long word, so a row of their output can
 *    never exceed `maxCols` and measuring it would pass every string ever
 *    written. The overflow this file reports is the text the helper had to
 *    *lose* — which is exactly the bug a 40-column screen hides.
 * 3. **It parses the ICU separately.** `formatMessage` swallows a syntax error
 *    and silently falls back to the default message (and `formatjs compile`
 *    reports `No messages found` on a flat catalog and exits 0), so a broken
 *    plural would otherwise reach a page as French text in an English
 *    session. `@formatjs/icu-messageformat-parser` is the only thing here that
 *    actually fails on it.
 * 4. **It reports everything, with a row and a column.** A translator fixing a
 *    catalog wants the whole list once, located precisely, not the first
 *    violation and another run.
 *
 * {@link checkCatalogs} takes the shipped catalogs by default and synthetic
 * ones by argument, so the CLI (`scripts/check-i18n.ts`) and the suite
 * (`check.test.ts`) exercise one implementation.
 */
import { parse } from '@formatjs/icu-messageformat-parser';
import { IntlErrorCode, createIntl, createIntlCache } from '@formatjs/intl';

import { fold, prose, verbatim as verbatimRow } from '../ui/format';
import { GEOMETRY, type Geometry } from '../ui/layout';
import {
  catalogs as shippedCatalogs,
  type MessageId,
  type TranslationValues,
} from './index';
import { DEFAULT_LOCALE, LOCALES } from './locale';
import {
  catalogSchema,
  createCatalogSchema,
  messageIds,
  resolve,
  type MessageConstraint,
  type ResolvedConstraint,
} from './schema';

/**
 * What the teleprinter can print: one row of unaccented upper-case ASCII.
 *
 * The same pin as `src/i18n/index.test.ts:131`, which asserts the *catalogs*
 * do not satisfy it. That is the division of labour: the catalogs are clean
 * UTF-8, and this is the assertion the folder has to make true.
 */
const PRINTABLE = /^[\x20-\x7E]*$/;

/** Where the first character outside {@link PRINTABLE} sits in a row. */
const UNPRINTABLE = /[^\x20-\x7E]/;

/**
 * The placeholder whose value is a locale code.
 *
 * `control.language.name` and `.aria` are `select`s with one branch per
 * shipped locale, and each catalog's longest branch is under a different code
 * (`src/i18n/schema.ts:227`). A single sample would check one branch and leave
 * the other — the longer one, in the other catalog — unmeasured, so a message
 * that takes `code` is rendered once per member of `LOCALES`.
 */
const LOCALE_CODE = 'code';

/** What went wrong, in the order a reader cares about it. */
export type ViolationKind =
  /** The message is not valid ICU; nothing downstream ran. */
  | 'icu'
  /** `formatMessage` reported an error — a placeholder with no value, say. */
  | 'format'
  /** A character survived {@link fold} that the teleprinter cannot print. */
  | 'character'
  /** The folded row is wider than the field it is printed in. */
  | 'width'
  /** The wrapped block claims more rows than the page has for it. */
  | 'height'
  /** Messages that share a row are, together, wider than the row. */
  | 'row';

export interface Violation {
  kind: ViolationKind;
  /** The catalog this was found in. */
  locale: string;
  /** The message, or for a `row` violation the budget (`row:<name>`). */
  id: MessageId | RowId;
  /** 1-based row of the rendered block. */
  row: number;
  /** 1-based column within that row. */
  col: number;
  /** What is wrong, in a translator's terms. */
  detail: string;
  /** The folded text of the offending row, for context. */
  printed: string;
}

/** A catalog as this file reads one: ids to ICU messages, possibly a draft. */
export type CatalogSet = Readonly<
  Record<string, Readonly<Partial<Record<MessageId, string>>>>
>;

export interface CheckOptions {
  /** Defaults to the shipped catalogs. */
  catalogs: CatalogSet;
  /** Entries layered over {@link catalogSchema}, for synthetic boxes. */
  schema: Readonly<Partial<Record<MessageId, MessageConstraint>>>;
  /** Defaults to {@link LOCALES}. */
  locales: readonly string[];
  /** Defaults to every id in the manifest. */
  ids: readonly MessageId[];
  /** The catalog an untranslated id falls back to, as `t()` does. */
  baseLocale: string;
  /**
   * The page geometry the manifest and the row budgets are derived from.
   * Defaults to the one the renderer draws at; a different one answers "what
   * would stop fitting if a column moved?" — see `layout.ts`.
   */
  geometry: Geometry;
  /**
   * Rows that carry several messages at once. Defaults to
   * {@link rowBudgets} of the geometry, and is skipped when `ids` leaves out
   * any key of a row, so a one-id synthetic run measures one id.
   */
  rowBudgets: readonly RowBudget[];
}

/**
 * One screen row that several messages share, and the columns it has.
 *
 * Per-key limits answer "does this message fit its field?". They cannot see
 * two fields on one 40-column line, each within its own limit and together
 * too wide — which is what a longer English word for one of them does. A
 * budget sums the folded worst-case width of each key and the fixed text
 * around them.
 *
 * Width is `chromeCols` + the sum of the cells + `gap` between neighbours,
 * where a cell is the key's folded width, or its entry in `pads` when the page
 * pads that column to a fixed width first (`column()`).
 */
export interface RowBudget {
  /** What the report calls the row: the page and the line. */
  name: string;
  /** The messages printed on it, left to right. */
  keys: readonly MessageId[];
  /** Columns between neighbouring keys: a blank, or a literal like ` -> `. */
  gap: number;
  /** Columns on the row that are not catalog text: margins, a reference. */
  chromeCols?: number;
  /** Minimum width of each key's cell, by position; shorter lists pad nothing. */
  pads?: readonly number[];
  /** Columns the row has. */
  maxCols: number;
}

/** The report's name for a row budget, in {@link Violation.id}. */
export type RowId = `row:${string}`;

/** The ICU parser throws a `SyntaxError` carrying where it stopped. */
interface IcuSyntaxError extends Error {
  location?: { start: { line: number; column: number } };
  originalMessage?: string;
}

/**
 * Every message in every catalog, measured against its box.
 *
 * Empty means the catalogs are safe to ship.
 */
export function checkCatalogs(
  options: Partial<CheckOptions> = {},
): Violation[] {
  const catalogs: CatalogSet = options.catalogs ?? shippedCatalogs;
  const schema = options.schema ?? {};
  const locales: readonly string[] = options.locales ?? LOCALES;
  const ids = options.ids ?? messageIds();
  const baseLocale = options.baseLocale ?? DEFAULT_LOCALE;
  // A manifest is only rebuilt for a geometry the caller supplied: the shipped
  // one is the module-level constant the rest of the suite reads.
  const geometry = options.geometry ?? GEOMETRY;
  const manifest =
    options.geometry === undefined
      ? catalogSchema
      : createCatalogSchema(geometry);
  const budgets = options.rowBudgets ?? rowBudgets(geometry);
  const measured = new Set<MessageId>(ids);
  const constraintOf = (id: MessageId) => resolve(schema[id] ?? manifest[id]);

  const base = catalogs[baseLocale] ?? {};
  const violations: Violation[] = [];

  // One cache for the run, as `src/i18n/index.ts:77` keeps one for the app:
  // the French formatters survive a trip through English and back.
  const cache = createIntlCache();

  for (const loc of locales) {
    // `formatMessage` does not throw; it hands its errors to `onError`. The
    // id being rendered is captured here so a report can name it.
    let current: MessageId | null = null;
    const formatErrors: string[] = [];
    const intl = createIntl(
      {
        locale: loc,
        defaultLocale: baseLocale,
        messages: catalogs[loc] ?? {},
        onError: (err) => {
          // An id the catalog has not translated yet is not a violation: `t()`
          // falls back to the base catalog on purpose, and the parity suite
          // owns that backlog (`src/i18n/index.ts:57`).
          if (err.code === IntlErrorCode.MISSING_TRANSLATION) return;
          formatErrors.push(err.message);
        },
      },
      cache,
    );

    for (const id of ids) {
      const message = catalogs[loc]?.[id] ?? base[id];
      if (message === undefined) continue;

      const constraint = constraintOf(id);

      const syntax = icuViolation(loc, id, message);
      if (syntax !== null) {
        violations.push(syntax);
        continue;
      }

      for (const values of valueSets(constraint.sampleValues, locales)) {
        current = id;
        formatErrors.length = 0;
        const printed = intl.formatMessage(
          { id, defaultMessage: base[id] },
          values,
        );
        const text = typeof printed === 'string' ? printed : printed.join('');

        for (const detail of formatErrors) {
          violations.push({
            kind: 'format',
            locale: loc,
            id: current,
            row: 1,
            col: 1,
            detail,
            printed: text,
          });
        }

        violations.push(...measure(loc, id, text, constraint));
      }
    }

    // Rows several messages share. Run after the per-key pass in the same
    // locale and through the same `intl`, so a budget and a field limit see
    // one rendering of each message.
    for (const budget of budgets) {
      if (!budget.keys.every((key) => measured.has(key))) continue;
      const found = measureRow(loc, budget, (id) => {
        const message = catalogs[loc]?.[id] ?? base[id];
        if (message === undefined || icuViolation(loc, id, message) !== null) {
          return null;
        }
        const constraint = constraintOf(id);
        if (constraint.offGrid) return null;
        formatErrors.length = 0;
        const widest = valueSets(constraint.sampleValues, locales).map(
          (values) => {
            const printed = intl.formatMessage(
              { id, defaultMessage: base[id] },
              values,
            );
            const text =
              typeof printed === 'string' ? printed : printed.join('');
            return fold(text, loc);
          },
        );
        return widest.reduce((a, b) =>
          Math.max(...a.split('\n').map((r) => r.length)) >=
          Math.max(...b.split('\n').map((r) => r.length))
            ? a
            : b,
        );
      });
      if (found !== null) violations.push(found);
    }
  }

  return violations;
}

/**
 * The screen rows that carry more than one message, found by reading
 * `src/ui/pages.ts` rather than by listing what looks related.
 *
 * - **`header.*`** — row 1 prints the title at `COL.TEXT` and the tag flush
 *   right; one budget per title, against the tag messages that can occupy it.
 * - **`index.balance`** — row 7: the subscriber's name and the balance
 *   flush right.
 * - **`bulletin.heads`** and **`bulletin.row.*`** — row 3's column heads and
 *   each case row's state, after the reference and subject columns.
 * - **`resolution.change.*`** — a change row: reference, the padded `from`
 *   state, ` -> `, the `to` state. Every pair, because the page can print any.
 * - **`guide.tariff.*`** — the two-column tariff table. Its left column is as
 *   wide as the widest left cell in *either* row, so each left is tried with
 *   each right.
 *
 * What is not here, on purpose: the hint row, the dossier's body and every
 * other row has a single message in it, which its per-key limit already
 * governs; and there is no footer action bar — the function keys are a DOM
 * overlay outside the 40x25 page (`src/ui/TerminalKeys.tsx`).
 *
 * Derived from a geometry, so a moved column moves the budget with it.
 */
export function rowBudgets(g: Geometry = GEOMETRY): RowBudget[] {
  const text = g.col.TEXT;
  const menuLabel = g.cols - g.col.MENU_LABEL - 1;
  const budgets: RowBudget[] = [];

  const titles = messageIds().filter((id) => id.startsWith('header.title.'));
  const tags = ['header.tag.error', 'header.tag.balance'] as const;
  for (const title of titles) {
    for (const tag of tags) {
      budgets.push({
        name: `${title}+${tag}`,
        keys: [title, tag],
        gap: 1,
        chromeCols: g.col.TEXT + g.header.TAG_MARGIN,
        maxCols: g.cols,
      });
    }
  }

  budgets.push({
    name: 'index.balance',
    keys: ['row.index.subscriber', 'row.index.balance'],
    gap: 1,
    chromeCols: text,
    maxCols: g.cols,
  });

  budgets.push({
    name: 'bulletin.heads',
    keys: ['menu.column.ref', 'menu.column.subject', 'menu.column.state'],
    gap: 1,
    pads: [g.bulletin.REF, g.bulletin.NAME],
    maxCols: menuLabel,
  });
  for (const state of ['pending', 'prevented', 'occurred'] as const) {
    budgets.push({
      name: `bulletin.row.${state}`,
      keys: [`menu.state.${state}`],
      gap: 0,
      chromeCols: g.bulletin.REF + 1 + g.bulletin.NAME + 1,
      maxCols: menuLabel,
    });
  }

  const states = ['pending', 'prevented', 'occurred'] as const;
  for (const from of states) {
    for (const to of states) {
      budgets.push({
        name: `resolution.change.${from}->${to}`,
        keys: [`row.resolution.state.${from}`, `row.resolution.state.${to}`],
        gap: g.resolution.ARROW.length,
        chromeCols: text + g.resolution.REF,
        pads: [g.stateCols],
        maxCols: g.cols,
      });
    }
  }

  const lefts = ['guide.tariff.read', 'guide.tariff.correction'] as const;
  const rights = ['guide.tariff.message', 'guide.tariff.annulation'] as const;
  for (const left of lefts) {
    for (const right of rights) {
      budgets.push({
        name: `${left}+${right}`,
        keys: [left, right],
        gap: 1,
        chromeCols: text,
        // `tariffRows()` pads the left cell to its width plus a blank, so a
        // floor of `tariffPadMin` columns is a floor of one less before it.
        pads: [g.tariffPadMin - 1],
        maxCols: g.cols,
      });
    }
  }

  return budgets;
}

/** The budgets of the geometry the renderer draws at. */
export const ROW_BUDGETS: readonly RowBudget[] = rowBudgets();

/**
 * One row's total width, or the violation if it is too wide.
 *
 * `widest` returns the folded worst-case text of a key in this locale, or
 * `null` when the key cannot be rendered (missing, or invalid ICU — already
 * reported by the per-key pass) and the row is skipped.
 */
function measureRow(
  locale: string,
  budget: RowBudget,
  widest: (id: MessageId) => string | null,
): Violation | null {
  const texts: string[] = [];
  for (const key of budget.keys) {
    const printed = widest(key);
    if (printed === null) return null;
    texts.push(printed);
  }

  const widths = texts.map((printed) =>
    Math.max(...printed.split('\n').map((row) => row.length)),
  );
  const chrome = budget.chromeCols ?? 0;
  const cells = widths.map((width, index) =>
    Math.max(width, budget.pads?.[index] ?? 0),
  );
  const gaps = budget.gap * Math.max(0, budget.keys.length - 1);
  const total = chrome + cells.reduce((sum, width) => sum + width, 0) + gaps;
  if (total <= budget.maxCols) return null;

  const parts = [
    ...(chrome > 0 ? [`fixed ${chrome}`] : []),
    ...budget.keys.map((key, index) =>
      cells[index] === widths[index]
        ? `${key} ${widths[index]}`
        : `${key} ${widths[index]} (padded to ${cells[index]})`,
    ),
    ...(gaps > 0 ? [`gaps ${gaps}`] : []),
  ];
  const gapText = ' '.repeat(budget.gap);
  const printed = ' '.repeat(chrome) + texts.map((text) => text).join(gapText);
  return {
    kind: 'row',
    locale,
    id: `row:${budget.name}`,
    row: 1,
    col: budget.maxCols + 1,
    detail:
      `Row "${budget.name}" width ${total} exceeds ${budget.maxCols} cols ` +
      `(${parts.join(' + ')})`,
    printed,
  };
}

/**
 * The value sets a message is rendered with: one, unless it switches on a
 * locale code — see {@link LOCALE_CODE}.
 */
function valueSets(
  sample: TranslationValues,
  locales: readonly string[],
): TranslationValues[] {
  if (!(LOCALE_CODE in sample)) return [sample];
  return locales.map((code) => ({ ...sample, [LOCALE_CODE]: code }));
}

/** The message's ICU, or where it stops being ICU. */
function icuViolation(
  locale: string,
  id: MessageId,
  message: string,
): Violation | null {
  try {
    parse(message, { captureLocation: true });
    return null;
  } catch (err) {
    const { location, message: kind, originalMessage } = err as IcuSyntaxError;
    return {
      kind: 'icu',
      locale,
      id,
      row: location?.start.line ?? 1,
      col: location?.start.column ?? 1,
      detail: `invalid ICU (${kind})${originalMessage ? `: ${originalMessage}` : ''}`,
      printed: message,
    };
  }
}

/**
 * The formatted message, put through the render boundary and measured.
 *
 * `offGrid` messages stop at the formatter: the language switcher is a DOM
 * control under the screen (`src/ui/LocaleSetting.tsx`), never folded, never
 * given a column budget — see `MessageConstraint.offGrid`.
 */
function measure(
  locale: string,
  id: MessageId,
  text: string,
  constraint: ResolvedConstraint,
): Violation[] {
  if (constraint.offGrid) return [];

  const { mode, maxCols, maxLines } = constraint;
  const folded = fold(text, locale);
  // Verbatim rows are measured before the cut, prose after the wrap: see the
  // module comment. Either way the string was folded first.
  const rows =
    mode === 'verbatim' ? folded.split('\n') : prose(text, locale, maxCols);
  const violations: Violation[] = [];

  rows.forEach((row, index) => {
    const at = row.search(UNPRINTABLE);
    if (!PRINTABLE.test(row) && at >= 0) {
      const char = String.fromCodePoint(row.codePointAt(at) ?? 0);
      const point = (row.codePointAt(at) ?? 0)
        .toString(16)
        .toUpperCase()
        .padStart(4, '0');
      violations.push({
        kind: 'character',
        locale,
        id,
        row: index + 1,
        col: at + 1,
        detail: `U+${point} ${JSON.stringify(char)} has no entry in FOLD_MAP and no accent to strip`,
        printed: row,
      });
    }

    if (row.length > maxCols) {
      const keeps =
        mode === 'verbatim'
          ? verbatimRow(text, locale, maxCols)
          : row.slice(0, maxCols);
      violations.push({
        kind: 'width',
        locale,
        id,
        row: index + 1,
        col: maxCols + 1,
        detail:
          `${row.length} columns in a ${maxCols}-column field; ` +
          `${JSON.stringify(keeps)} prints and ${JSON.stringify(row.slice(maxCols))} is lost`,
        printed: row,
      });
    }
  });

  if (rows.length > maxLines) {
    violations.push({
      kind: 'height',
      locale,
      id,
      row: maxLines + 1,
      col: 1,
      detail:
        `${rows.length} rows in a ${maxLines}-row block; ` +
        `${JSON.stringify(rows[maxLines])} lands on the row below`,
      printed: rows[maxLines] ?? '',
    });
  }

  return violations;
}

/** One violation, as a line a translator can act on. */
export function formatViolation(violation: Violation): string {
  return `${violation.locale} ${describe(violation)}`;
}

/** The same line without the locale, for a report that groups by catalog. */
function describe({ id, row, col, kind, detail }: Violation): string {
  // A row budget is named in its own detail; it has no single id to lead with.
  if (kind === 'row') return detail;
  return `${id} ${row}:${col} ${kind} — ${detail}`;
}

/**
 * The whole run, as the CLI and a failing assertion both print it.
 *
 * Grouped by catalog, because a violation is almost always one translator's
 * to fix, and a clean run names the locales it looked at — an empty report
 * and a report over an empty locale list would otherwise read the same.
 */
export function report(
  violations: readonly Violation[],
  locales: readonly string[] = LOCALES,
): string {
  if (violations.length === 0) return `i18n OK (${locales.join(', ')})`;

  const seen = [...new Set(violations.map((violation) => violation.locale))];
  const blocks = seen.map((locale) =>
    [
      `[${locale}]`,
      ...violations
        .filter((violation) => violation.locale === locale)
        .map((violation) => `  ${describe(violation)}`),
    ].join('\n'),
  );
  const count =
    violations.length === 1 ? '1 violation' : `${violations.length} violations`;
  return [...blocks, '', `i18n: ${count} in ${seen.join(', ')}.`].join('\n');
}
