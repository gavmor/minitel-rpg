/**
 * What each message is allowed to look like once it reaches the screen.
 *
 * The catalogs say *what* the service prints; this file says *where it has to
 * fit*. A 40x25 page has no scrollbar and no reflow: a string that grew in
 * translation does not push the layout down, it is silently cut by `fit()` or
 * it runs over the row below. The manifest is the machine-readable version of
 * the geometry that is otherwise buried in `src/ui/pages.ts`, so a width check
 * can be written once against data instead of once per page.
 *
 * Four things are deliberate:
 *
 * 1. **`MessageId` comes from the French catalog**, re-used from `./index`
 *    rather than restated. `catalogSchema` is annotated as a full
 *    `Record<MessageId, …>` object literal, so `tsc` fails two ways: a catalog
 *    key with no entry is a missing property, and an entry with no catalog key
 *    is an excess property. `npm run build` is the parity check; nothing here
 *    has to be remembered.
 * 2. **The two modes are the two render helpers.** `wrap` is what `prose()`
 *    does (`src/ui/format.ts:205`) — fold, then word-wrap at a width, over
 *    several rows. `verbatim` is what `verbatim()` does
 *    (`src/ui/format.ts:217`) — fold, then cut to one row that keeps its
 *    shape. Choosing a mode here names which of those two a string goes
 *    through today; it does not invent a third policy.
 * 3. **Widths are derived, not typed in.** `COLS` comes from the kit and every
 *    budget below is computed from it, with the line of `src/ui/pages.ts` that
 *    imposes it named in the comment. If a page moves a column, the number to
 *    change is here, once.
 * 4. **The budgets describe the *folded* string.** The catalogs are clean UTF-8
 *    and the Bureau's printer folds to unaccented upper-case ASCII at the
 *    render boundary (`fold()`, `src/ui/format.ts:162`). Folding can make a
 *    string longer (`Œ`->`OE`, `…`->`...`), so a consumer of this manifest
 *    must fold first and measure after — the order `prose()` and `verbatim()`
 *    already enforce.
 *
 * `sampleValues` are the *worst* case, not a typical one: the longest value a
 * placeholder can hold, so that a check driven by this file fails before a
 * subscriber with a long name does.
 */
import { COLS } from 'videotex-ui';

import type { MessageId, TranslationValues } from './index';

/** Columns a message gets when nothing narrower applies: the full page. */
export const DEFAULT_MAX_COLS = COLS;

/**
 * Rows a wrapped block gets when its entry does not say.
 *
 * The tallest prose block any page draws is the dossier body — rows 5 to 18
 * inclusive, `src/ui/pages.ts:351` — so fourteen rows is the most a message
 * can claim anywhere today without being given its own budget.
 */
export const DEFAULT_MAX_LINES = 14;

/**
 * The column budgets the pages actually impose, each with the line that sets it.
 *
 * These are widths in characters, after folding. Where a page prints at a
 * column other than 0 the budget is `COLS` minus that column: `lines()`
 * (`src/ui/pages.ts:253`) cuts every row to `COLS - col`.
 */
export const WIDTH = {
  /** Body text at `COL.TEXT` (column 1): `src/ui/pages.ts:63`. */
  TEXT: COLS - 1,
  /** An indented block under a heading, at column 2: `pages.ts:415`, `:541`. */
  INDENTED: COLS - 3,
  /** The blue header's title: `verbatim(title, locale, 28)`, `pages.ts:223`. */
  HEADER_TITLE: 28,
  /** The header's right-hand tag: `verbatim(right, locale, 9)`, `pages.ts:227`. */
  HEADER_TAG: 9,
  /** A menu label; the kit prints `" N "` then a blank first: `pages.ts:128`. */
  MENU_LABEL: COLS - 4 - 1,
} as const;

/**
 * The longest value each kind of placeholder can hold.
 *
 * Shared so that a worst case is decided once. The lengths are real limits,
 * not guesses: `name` is the 30 columns of the intervention form's zone
 * (`src/App.tsx:366`), `subject` the 38 columns of the message body zone
 * (`src/App.tsx:337`). `count` is four digits — more than any page can reach
 * today, which is the point: French groups it with U+202F and English with a
 * comma, and the folder has to turn both into something printable.
 *
 * `month` and `weekday` are here for the messages that do not exist yet: no
 * catalog string takes a date placeholder today (dates reach the screen as
 * pre-formatted `datetime` strings from `src/game/content.ts`). Nine
 * characters is the worst case across both shipped locales — `septembre` and
 * `September`, `Wednesday` against a French weekday's eight.
 */
export const WORST_CASE = {
  count: 9999,
  month: 'September',
  weekday: 'Wednesday',
  name: 'MARCHAND-TOUSSAINT, JEAN-LOUIS',
  subject: 'RÉUNION TRIMESTRIELLE DES ABONNÉS 1985',
} as const;

/**
 * How a message is printed.
 *
 * - `verbatim`: one row, folded and cut (`verbatim()`, `src/ui/format.ts:217`).
 *   The string has to fit `maxCols`; there is no second row to run onto.
 * - `wrap`: prose, folded then word-wrapped (`prose()`, `src/ui/format.ts:205`)
 *   at `maxCols`, over at most `maxLines` rows.
 */
export type RenderMode = 'wrap' | 'verbatim';

export interface MessageConstraint {
  mode: RenderMode;
  /** Columns per row, after folding. Defaults to {@link DEFAULT_MAX_COLS}. */
  maxCols?: number;
  /** Rows the block may occupy. Always 1 for `verbatim`. */
  maxLines?: number;
  /**
   * Worst-case values for every placeholder the message takes.
   *
   * Typed as the library's own argument type rather than a loose record, so
   * that an entry whose sample cannot actually be passed to `t()` is a
   * compile error here instead of a surprise at the call site.
   */
  sampleValues?: TranslationValues;
  /**
   * The string is drawn outside the 40x25 grid, so no column budget applies.
   *
   * The language switcher is a DOM control in the block under the screen
   * (`src/ui/LocaleSetting.tsx`), not page text: it claims no row from any
   * page, it is never folded, it reflows with the stylesheet, and an
   * accessible name is read aloud rather than printed. `maxCols` for these
   * ids is the page default and means nothing; a width check should skip them
   * rather than assert a budget the layout does not have.
   */
  offGrid?: boolean;
}

/** A constraint with every default filled in. */
export interface ResolvedConstraint {
  mode: RenderMode;
  maxCols: number;
  maxLines: number;
  sampleValues: TranslationValues;
  offGrid: boolean;
}

/**
 * Every message, and the box it has to fit in.
 *
 * The mode of each entry is how the string is drawn *today*: almost everything
 * the service prints is one folded, cut row at a fixed position, so `verbatim`
 * is the common case and `wrap` is reserved for the block that genuinely
 * reflows. Where a page draws a block in fewer rows than it has, the budget
 * below is the number of rows available before the next occupied row — what
 * would actually collide — and the comment says how many are drawn now.
 */
export const catalogSchema: Readonly<Record<MessageId, MessageConstraint>> = {
  /** Header title of the index, cut at 28: `pages.ts:287`. Also the service
   * row's `left` field, where it costs 11 of 40 columns (`status.ts:30`) — if
   * it ever grows past ~20 there, re-read `messageWidth()` (`status.ts:79`). */
  'service.title': { mode: 'verbatim', maxCols: WIDTH.HEADER_TITLE },
  /** One row under the double-size title, row 6: `pages.ts:289`. */
  'service.subtitle': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  /** The public-trace warning, drawn on rows 19-20 of the index
   * (`pages.ts:301`, `:304`). Rows 21-22 are free before the rule on row 23
   * (`ROW.RULE`, `pages.ts:55`), so four rows is what the page can absorb;
   * two is what it draws. */
  'service.notice': { mode: 'wrap', maxCols: WIDTH.TEXT, maxLines: 4 },

  /** Index menu items, cut by the kit at `MENU_LABEL_WIDTH`: `pages.ts:128`. */
  'menu.bulletin': { mode: 'verbatim', maxCols: WIDTH.MENU_LABEL },
  'menu.journal': { mode: 'verbatim', maxCols: WIDTH.MENU_LABEL },
  'menu.mailbox': { mode: 'verbatim', maxCols: WIDTH.MENU_LABEL },
  'menu.close': { mode: 'verbatim', maxCols: WIDTH.MENU_LABEL },

  /** Header title of the bulletin: `pages.ts:312`. */
  'bulletin.title': { mode: 'verbatim', maxCols: WIDTH.HEADER_TITLE },
  /** The empty-bulletin notice, one row at row 5: `pages.ts:314`. */
  'bulletin.empty': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  /** The dossier tally on the index, row 16: `pages.ts:293`. One row, and the
   * count is formatted by the locale — French puts U+202F inside 9 999, which
   * the folder turns back into a plain space. */
  'bulletin.count': {
    mode: 'verbatim',
    maxCols: WIDTH.TEXT,
    sampleValues: { count: WORST_CASE.count },
  },

  /** Header title of the access log: `pages.ts:369`. */
  'journal.title': { mode: 'verbatim', maxCols: WIDTH.HEADER_TITLE },
  /** The register subtitle, one row at row 3: `pages.ts:370`. */
  'journal.subtitle': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  /** The empty-log notice, one row at row 5: `pages.ts:374`. */
  'journal.empty': { mode: 'verbatim', maxCols: WIDTH.TEXT },

  /** Header title of the mailbox: `pages.ts:398`. */
  'mailbox.title': { mode: 'verbatim', maxCols: WIDTH.HEADER_TITLE },
  /** The empty-mailbox notice, one row at row 5: `pages.ts:403`. */
  'mailbox.empty': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  /** A filed message, quoted back under its recipient. The only catalog string
   * that reflows: `prose(body, locale, COLS - 3)` hard-sliced to two rows,
   * four messages to a page (`pages.ts:415`). Two rows is a real ceiling —
   * a third would land on the next message's `A:` row. */
  'mailbox.quoted': {
    mode: 'wrap',
    maxCols: WIDTH.INDENTED,
    maxLines: 2,
    sampleValues: { subject: WORST_CASE.subject },
  },

  /** Connection time in prose. No page prints this form yet: the balance is
   * drawn by `minutes()` as `N MN` (`src/ui/format.ts:274`) in the 7-column
   * SOLDE field (`pages.ts:291`) and in the service row's `right` field
   * (`status.ts:91`). Budgeted here as a full text row, which is where a
   * sentence this long can go; wiring it into either of those two instead
   * means dropping `maxCols` to 7 and re-reading `messageWidth()`, because
   * `right` is what the service row's message budget is measured against. */
  'session.minutes': {
    mode: 'verbatim',
    maxCols: WIDTH.TEXT,
    sampleValues: { count: WORST_CASE.count },
  },

  /** The switcher's visible label, in the control block under the screen:
   * `src/ui/LocaleSetting.tsx:57`. Off the grid — see
   * {@link MessageConstraint.offGrid}. */
  'setting.language': { mode: 'verbatim', offGrid: true },
  /** The language the switcher currently shows: `LocaleSetting.tsx:59`. A
   * `select`, so there is one branch per code; the sample picks the longest
   * branch of the French catalog (`fr` -> «Français», eight characters, against
   * seven for «Anglais»). A thorough check should put every member of
   * `LOCALES` through it rather than this one value — each catalog is longest
   * under a different code. */
  'setting.language.name': {
    mode: 'verbatim',
    offGrid: true,
    sampleValues: { code: 'fr' },
  },
  /** The switcher's accessible name — the state plus what a press does, read
   * aloud and never printed: `LocaleSetting.tsx:54`. The sample is the longest
   * branch (`en` -> «Langue : anglais. Choisir le français.», 38 characters);
   * same caveat as above about covering every code. */
  'setting.language.control': {
    mode: 'verbatim',
    offGrid: true,
    sampleValues: { code: 'en' },
  },

  /** The header tag on a page whose reference is gone, cut at 9:
   * `pages.ts:278`. */
  'error.title': { mode: 'verbatim', maxCols: WIDTH.HEADER_TAG },
  /** The unknown-reference line, one row at row 5: `pages.ts:279`. The service
   * row says the same thing in 31 columns (`REFUSAL.NO_SUCH_CASE`,
   * `status.ts:35`); that string is not this one. */
  'error.unknownRef': { mode: 'verbatim', maxCols: WIDTH.TEXT },
};

/**
 * Every id in the catalog, typed.
 *
 * `Object.keys` widens to `string[]`; the cast is sound because
 * `catalogSchema` is a complete `Record<MessageId, …>` — `tsc` rejects the
 * file otherwise, which is the whole point of the annotation above.
 */
export function messageIds(): MessageId[] {
  return Object.keys(catalogSchema) as MessageId[];
}

/**
 * One entry with its defaults filled in.
 *
 * Separate from {@link resolveConstraint} so that a checker driven by a
 * *synthetic* entry — a test fixture that is deliberately too wide — applies
 * exactly the same defaults as the shipped manifest, instead of restating
 * them and drifting.
 */
export function resolve(constraint: MessageConstraint): ResolvedConstraint {
  const { mode, maxCols, maxLines, sampleValues, offGrid } = constraint;
  return {
    mode,
    maxCols: maxCols ?? DEFAULT_MAX_COLS,
    maxLines: maxLines ?? (mode === 'verbatim' ? 1 : DEFAULT_MAX_LINES),
    sampleValues: sampleValues ?? {},
    offGrid: offGrid ?? false,
  };
}

/** The constraint for `id`, with the defaults applied. */
export function resolveConstraint(id: MessageId): ResolvedConstraint {
  return resolve(catalogSchema[id]);
}
