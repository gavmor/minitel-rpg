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
  /** Body text at `COL.TEXT` (column 1), the commonest field. */
  TEXT: COLS - 1,
  /** An indented block under a heading, at column 2: the mailbox and the
   * resolution page both print their second line there. */
  INDENTED: COLS - 3,
  /** A case screen's body, printed from column 0: `casePage()` in `pages.ts`. */
  BODY: COLS,
  /** The blue header's title: `verbatim(title, locale, 28)` in `header()`. */
  HEADER_TITLE: 28,
  /** The header's right-hand tag: `verbatim(right, locale, 9)` in `header()`. */
  HEADER_TAG: 9,
  /** A menu label; the kit prints `" N "` then a blank first. */
  MENU_LABEL: COLS - 4 - 1,
  /** A label printed to the left of a form zone on the same row: the message
   * form's `DESTINATAIRE:` stops one column short of `COL.MESSAGE_TO`. */
  ZONE_LABEL: 13,
  /** `A:` and its recipient, which stop one column before the timestamp at
   * `COL.MAILBOX_STAMP`. */
  MAILBOX_TO: 27 - 1 - 1,
  /** The subscriber's name on the index. The balance is printed flush right
   * and the name takes what is left, so this is what remains beside the
   * longest balance a four-figure connection can print. */
  SUBSCRIBER: 22,
  /** A key legend's gloss in the guide: the name and its dots fill 13. */
  GUIDE_GLOSS: COLS - 1 - 13,
  /** One cell of the guide's two-column tariff table; `tariffRows()` pads the
   * left one to the widest plus a blank, so two of these have to fit a row. */
  TARIFF_CELL: 19,
  /**
   * What the service row gives its message.
   *
   * `messageWidth()` (`src/ui/status.ts`) is `COLS - 2 - right.length`, and
   * `right` is the folded balance — `999 MIN` at the three-figure balance a
   * long session reaches. The composition of these strings (and the clamp
   * that backs it) is asserted across both catalogs in `status.test.ts`;
   * what the manifest owns is each message on its own.
   */
  SERVICE_MESSAGE: COLS - 2 - 7,
} as const;

/**
 * The longest value each kind of placeholder can hold.
 *
 * Shared so that a worst case is decided once, and bounded by what the game
 * can actually produce rather than by what a number could be:
 *
 * - `count` is four digits — more than any page can reach today, which is the
 *   point: French groups it with U+202F and English with a comma, and the
 *   folder has to turn both into something printable.
 * - `version` is two digits. A version is bumped by a published correction at
 *   six minutes each, against an allowance of thirty an issue, so ninety-nine
 *   amendments to one page is already far past play.
 * - `actor` and `name`: the subscriber is `DURAND` and no screen can rename
 *   them, so the long one is a case subject — the 30 columns of the
 *   intervention form's zone.
 * - `recipient` is the 20 columns of the message form's `DESTINATAIRE` zone.
 * - `cost` is the dearest action (`COSTS.CORRECTION`) and `balance` a
 *   four-figure connection, both already folded, since they reach a message
 *   as the rendered `unit.minutes`.
 *
 * `month` and `weekday` are here for the messages that do not exist yet: no
 * catalog string takes a date placeholder today (dates reach the screen as
 * pre-formatted `datetime` strings from `src/game/content.ts`). Nine
 * characters is the worst case across both shipped locales — `septembre` and
 * `September`, `Wednesday` against a French weekday's eight.
 */
export const WORST_CASE = {
  count: 9999,
  version: 99,
  issue: 99,
  /**
   * The dearest an action can be and still be payable.
   *
   * Costs are constants (`COSTS`, `src/game/store.ts`) against an allowance of
   * thirty minutes an issue; the dearest today is six. Nine is the ceiling a
   * single-digit tariff can reach, and the row budgets below are measured at
   * it — a two-figure tariff is a change to the hint row as well as to
   * `COSTS`.
   */
  costUnits: 9,
  month: 'September',
  weekday: 'Wednesday',
  actor: 'DURAND',
  name: 'MARCHAND-TOUSSAINT, JEAN-LOUIS',
  recipient: 'COMMISSARIAT 75015-C',
  ref: 'PC-4417',
  subject: 'RÉUNION TRIMESTRIELLE DES ABONNÉS 1985',
  offence: 'OBSTRUCTION OF THE PREDICTION SERVICE',
  /** A status label, padded to nine columns before it is interpolated. */
  status: 'PREVENTED',
  /** The service row's longest deed, which `status.charged` frames. */
  deed: 'REQUEST TRANSMITTED',
  cost: '6 MIN',
  balance: '9,999 MIN',
  date: '13/03 08:05',
  place: 'PL. 92044-A',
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
 * Shorthands for the boxes several ids share.
 *
 * A family of messages that are printed in the same place by the same call —
 * thirteen resolution reasons, fifteen hint rows, twelve precog readings —
 * has one box, not thirteen copies of it. Naming it once means the box is
 * changed once, and an entry that deviates is visibly deviating.
 */
const REASON: MessageConstraint = {
  mode: 'wrap',
  maxCols: WIDTH.INDENTED,
  maxLines: 2,
};

const HINT: MessageConstraint = { mode: 'verbatim', maxCols: WIDTH.TEXT };

const TARIFF: MessageConstraint = {
  mode: 'verbatim',
  maxCols: WIDTH.TARIFF_CELL,
  sampleValues: { amount: WORST_CASE.cost },
};

const SERVICE_MESSAGE: MessageConstraint = {
  mode: 'verbatim',
  maxCols: WIDTH.SERVICE_MESSAGE,
};

const OFF_GRID: MessageConstraint = { mode: 'verbatim', offGrid: true };

/** A predicted offence, nested into `report.offence`; one row on its own. */
const OFFENCE: MessageConstraint = {
  mode: 'wrap',
  maxCols: WIDTH.BODY,
  maxLines: 1,
};

/** The narrative of one majority-report screen: rows 5-18 less its chrome. */
const REPORT: MessageConstraint = {
  mode: 'wrap',
  maxCols: WIDTH.BODY,
  maxLines: 8,
};

/** A precog's reading, which has rows 5-18 to itself. */
const READING: MessageConstraint = {
  mode: 'wrap',
  maxCols: WIDTH.BODY,
  maxLines: DEFAULT_MAX_LINES,
};

/** One line of an amendment trail; four of them share rows 5-18. */
const AMENDMENT: MessageConstraint = {
  mode: 'wrap',
  maxCols: WIDTH.BODY,
  maxLines: 2,
};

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
  // --- the index, and the service's own name -------------------------------

  /** Header title of the index, and the `<Title>` under it. Also the service
   * row's `left` field, where it costs 11 of 40 columns (`SERVICE_NAME`,
   * `status.ts`) — if it ever grows past ~20 there, re-read `messageWidth()`. */
  'service.title': { mode: 'verbatim', maxCols: WIDTH.HEADER_TITLE },
  /** One row under the double-size title, row 6. */
  'service.subtitle': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  /** Row 7, left of the balance. See {@link WIDTH.SUBSCRIBER}: the balance is
   * printed flush right and this takes what is left. */
  'service.subscriber': {
    mode: 'verbatim',
    maxCols: WIDTH.SUBSCRIBER,
    sampleValues: { name: WORST_CASE.actor },
  },
  /** Row 7, flush right, and the only thing on that row with a fixed end. */
  'service.balance': {
    mode: 'verbatim',
    maxCols: WIDTH.TEXT,
    sampleValues: { amount: WORST_CASE.balance },
  },
  /** The dossier tally, row 16. `=0` rather than a `(S)` suffix. */
  'service.bulletinCount': {
    mode: 'verbatim',
    maxCols: WIDTH.TEXT,
    sampleValues: { count: WORST_CASE.count },
  },
  /** The access-log tally, row 17. */
  'service.journalCount': {
    mode: 'verbatim',
    maxCols: WIDTH.TEXT,
    sampleValues: { count: WORST_CASE.count },
  },
  /** The public-trace warning, drawn on rows 19-20 of the index. Rows 21-22
   * are free before the rule on row 23 (`ROW.RULE`), so four rows is what the
   * page can absorb; two is what it draws. */
  'service.notice': { mode: 'wrap', maxCols: WIDTH.TEXT, maxLines: 4 },

  /** Connection time, nested into every message that quotes an amount: the
   * header tag of a form, the balance, a tariff, a charge on the service row.
   * The tag is the tightest of those at nine columns. */
  'unit.minutes': {
    mode: 'verbatim',
    maxCols: WIDTH.HEADER_TAG,
    sampleValues: { count: WORST_CASE.count },
  },

  // --- menus ---------------------------------------------------------------

  /** Index menu items, cut by the kit at `MENU_LABEL_WIDTH`. */
  'menu.bulletin': { mode: 'verbatim', maxCols: WIDTH.MENU_LABEL },
  'menu.journal': { mode: 'verbatim', maxCols: WIDTH.MENU_LABEL },
  'menu.mailbox': { mode: 'verbatim', maxCols: WIDTH.MENU_LABEL },
  'menu.message': {
    mode: 'verbatim',
    maxCols: WIDTH.MENU_LABEL,
    sampleValues: { cost: WORST_CASE.costUnits },
  },
  'menu.close': { mode: 'verbatim', maxCols: WIDTH.MENU_LABEL },
  'menu.guide': {
    mode: 'verbatim',
    maxCols: WIDTH.MENU_LABEL,
    sampleValues: { cost: WORST_CASE.costUnits },
  },
  /** The one item of the case menu, row 21. */
  'menu.intervention': {
    mode: 'verbatim',
    maxCols: WIDTH.MENU_LABEL,
    sampleValues: { cost: WORST_CASE.costUnits },
  },

  // --- column headings -----------------------------------------------------

  /** The bulletin's three column headings, row 3: `column(…, 8)`,
   * `column(…, 19)` and what is left of the menu label. */
  'field.ref': { mode: 'verbatim', maxCols: 8 },
  'field.subject': { mode: 'verbatim', maxCols: 19 },
  'field.state': { mode: 'verbatim', maxCols: 8 },

  // --- the bulletin --------------------------------------------------------

  'bulletin.title': { mode: 'verbatim', maxCols: WIDTH.HEADER_TITLE },
  /** The empty-bulletin notice, one row at row 5. */
  'bulletin.empty': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  /** The version and amendment trail under each bulletin row. */
  'bulletin.amendments': {
    mode: 'verbatim',
    maxCols: WIDTH.MENU_LABEL,
    sampleValues: { version: WORST_CASE.version, count: WORST_CASE.version },
  },

  /** The ETAT column of the bulletin and of every dossier summary. Padded to
   * nine columns by `column()` before anything is printed after it, so nine
   * is both the budget and the alignment. */
  'status.pending': { mode: 'verbatim', maxCols: 9 },
  'status.prevented': { mode: 'verbatim', maxCols: 9 },
  'status.occurred': { mode: 'verbatim', maxCols: 9 },

  // --- a dossier -----------------------------------------------------------

  /** Header title where a case is expected but the reference is gone. */
  'case.unknownTitle': { mode: 'verbatim', maxCols: WIDTH.HEADER_TITLE },
  /** Row 5 of a dossier screen that has no page at this index. */
  'case.empty': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  /** The dossier's own status line, row 19. `status` arrives padded to nine
   * so the version starts in the same column whatever the state. */
  'case.state': {
    mode: 'verbatim',
    maxCols: WIDTH.TEXT,
    sampleValues: {
      status: WORST_CASE.status,
      version: WORST_CASE.version,
      date: WORST_CASE.date,
    },
  },
  /** The screen's own title, row 3, cut at `COLS - 2`. */
  'case.report.title': {
    mode: 'verbatim',
    maxCols: COLS - 2,
    sampleValues: { ref: WORST_CASE.ref, page: 9, total: 9 },
  },
  'case.reading.title': {
    mode: 'verbatim',
    maxCols: COLS - 2,
    // The longer branch: a minority reading says so in its title.
    sampleValues: { ref: WORST_CASE.ref, precog: 'DONNA', dissenting: 'yes' },
  },
  'case.amendments.title': {
    mode: 'verbatim',
    maxCols: COLS - 2,
    sampleValues: { ref: WORST_CASE.ref, version: WORST_CASE.version },
  },

  // --- the majority report's header block ----------------------------------

  /** Composed by `caseView()` from the case's own fields and printed verbatim
   * from column 0, so it is the full 40. */
  'report.heading': {
    mode: 'verbatim',
    maxCols: WIDTH.BODY,
    sampleValues: { ref: WORST_CASE.ref, version: WORST_CASE.version },
  },
  'report.heading.continued': {
    mode: 'verbatim',
    maxCols: WIDTH.BODY,
    sampleValues: { ref: WORST_CASE.ref },
  },
  /** Label and value, allowed to wrap: a long subject is worth a second row,
   * and the report's prose has eight of the fourteen it does not use. */
  'report.subject': {
    mode: 'wrap',
    maxCols: WIDTH.BODY,
    maxLines: 2,
    sampleValues: { name: WORST_CASE.name },
  },
  'report.offence': {
    mode: 'wrap',
    maxCols: WIDTH.BODY,
    maxLines: 2,
    sampleValues: { offence: WORST_CASE.offence },
  },
  /** Two columns on one row: it must not reflow, or the place code moves. */
  'report.when': {
    mode: 'verbatim',
    maxCols: WIDTH.BODY,
    sampleValues: { date: WORST_CASE.date, place: WORST_CASE.place },
  },

  // --- the dossier summary on the correction and annulment forms -----------

  'summary.ref': {
    mode: 'verbatim',
    maxCols: COLS - 2,
    sampleValues: { ref: WORST_CASE.ref },
  },
  'summary.subject': {
    mode: 'verbatim',
    maxCols: WIDTH.TEXT,
    sampleValues: { name: WORST_CASE.name },
  },
  'summary.when': {
    mode: 'verbatim',
    maxCols: WIDTH.TEXT,
    sampleValues: { date: WORST_CASE.date, place: WORST_CASE.place },
  },
  'summary.state': {
    mode: 'verbatim',
    maxCols: WIDTH.TEXT,
    sampleValues: { status: WORST_CASE.status, version: WORST_CASE.version },
  },

  // --- the access log ------------------------------------------------------

  'journal.title': { mode: 'verbatim', maxCols: WIDTH.HEADER_TITLE },
  /** The register subtitle, one row at row 3. */
  'journal.subtitle': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  /** The empty-log notice, one row at row 5. */
  'journal.empty': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  /** What stands where a case reference would, on a service-level entry. */
  'journal.service': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  /** The timestamp and reference of one entry, row 5 + 2n. */
  'journal.entry': {
    mode: 'verbatim',
    maxCols: WIDTH.TEXT,
    sampleValues: { time: WORST_CASE.date, ref: WORST_CASE.ref },
  },

  /** The published line of an entry, indented one column under its stamp.
   * These are also what the game core stores in `AccessLogEntry.text`. */
  'log.consulte': {
    mode: 'verbatim',
    maxCols: WIDTH.INDENTED,
    sampleValues: { actor: WORST_CASE.actor },
  },
  'log.correction': {
    mode: 'verbatim',
    maxCols: WIDTH.INDENTED,
    sampleValues: { actor: WORST_CASE.actor },
  },
  'log.annulation': {
    mode: 'verbatim',
    maxCols: WIDTH.INDENTED,
    sampleValues: { actor: WORST_CASE.actor },
  },
  'log.intervention': {
    mode: 'verbatim',
    maxCols: WIDTH.INDENTED,
    sampleValues: { actor: WORST_CASE.actor },
  },
  'log.message': {
    mode: 'verbatim',
    maxCols: WIDTH.INDENTED,
    sampleValues: { actor: WORST_CASE.actor },
  },

  // --- the mailbox ---------------------------------------------------------

  'mailbox.title': { mode: 'verbatim', maxCols: WIDTH.HEADER_TITLE },
  'mailbox.count': {
    mode: 'verbatim',
    maxCols: WIDTH.TEXT,
    sampleValues: { count: WORST_CASE.count },
  },
  /** The empty-mailbox notice, one row at row 5. */
  'mailbox.empty': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  /** The recipient of a filed message, stopping short of its timestamp. */
  'mailbox.to': {
    mode: 'verbatim',
    maxCols: WIDTH.MAILBOX_TO,
    sampleValues: { name: WORST_CASE.recipient },
  },

  // --- the forms -----------------------------------------------------------

  /** The price line every form ends its explanation with. */
  'form.cost': {
    mode: 'verbatim',
    maxCols: WIDTH.TEXT,
    sampleValues: { amount: WORST_CASE.balance },
  },
  /** Printed one row under the last zone of every form that opens a keyboard
   * (QA `t_ea95c9aa`, D1). */
  'form.keyboardHint': { mode: 'verbatim', maxCols: WIDTH.TEXT },

  'form.message.title': { mode: 'verbatim', maxCols: WIDTH.HEADER_TITLE },
  /** On the same row as its zone, which starts at `COL.MESSAGE_TO`. */
  'form.message.recipient': { mode: 'verbatim', maxCols: WIDTH.ZONE_LABEL },
  'form.message.text': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  /** Row 8; row 9 is free before the price on row 10. */
  'form.message.explain': { mode: 'wrap', maxCols: WIDTH.TEXT, maxLines: 2 },
  'form.message.trace': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  /** The sample log line the form quotes, row 13. */
  'form.message.traceLine': {
    mode: 'verbatim',
    maxCols: COLS - 2,
    sampleValues: { name: WORST_CASE.actor },
  },

  'form.correction.title': { mode: 'verbatim', maxCols: WIDTH.HEADER_TITLE },
  'form.correction.reason': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  /** Rows 12-14, with row 15 free before the price on row 16. */
  'form.correction.explain': { mode: 'wrap', maxCols: WIDTH.TEXT, maxLines: 4 },

  'form.annulation.title': { mode: 'verbatim', maxCols: WIDTH.HEADER_TITLE },
  /** Rows 9-10, with row 11 free before the trace on row 12. */
  'form.annulation.confirm': { mode: 'wrap', maxCols: WIDTH.TEXT, maxLines: 3 },
  /** Rows 12-13, with row 14 free before the price on row 15. */
  'form.annulation.trace': { mode: 'wrap', maxCols: WIDTH.TEXT, maxLines: 3 },

  'form.intervention.title': { mode: 'verbatim', maxCols: WIDTH.HEADER_TITLE },
  'form.intervention.name': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  'form.intervention.place': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  /** Rows 11-13, with row 14 free before the price on row 15. */
  'form.intervention.explain': {
    mode: 'wrap',
    maxCols: WIDTH.TEXT,
    maxLines: 4,
  },
  /** Row 17, with row 18 free before the rule. */
  'form.intervention.trace': { mode: 'wrap', maxCols: WIDTH.TEXT, maxLines: 2 },

  // --- the end of an issue -------------------------------------------------

  'resolution.title': {
    mode: 'verbatim',
    maxCols: WIDTH.HEADER_TITLE,
    sampleValues: { issue: WORST_CASE.issue },
  },
  'resolution.noneTitle': { mode: 'verbatim', maxCols: WIDTH.HEADER_TITLE },
  'resolution.none': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  'resolution.intro': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  /** Rows 21-22, the last before the rule. */
  'resolution.named': { mode: 'wrap', maxCols: WIDTH.TEXT, maxLines: 2 },
  'resolution.notNamed': { mode: 'wrap', maxCols: WIDTH.TEXT, maxLines: 2 },

  /** Why a dossier moved, indented under its row and hard-sliced to two: the
   * third row would land on the next dossier's status line. */
  'resolution.reason.closed': REASON,
  'resolution.reason.prevented': REASON,
  'resolution.reason.wrongIntervention': REASON,
  'resolution.reason.correctionRejected': REASON,
  'resolution.reason.annulledOccurred': REASON,
  'resolution.reason.noIntervention': REASON,
  'resolution.reason.correctionPublished': REASON,
  'resolution.reason.unfoundedIntervention': REASON,
  'resolution.reason.uncontested': REASON,
  'resolution.reason.annulledPrevented': REASON,
  'resolution.reason.correctionSpread': REASON,
  'resolution.reason.read': REASON,
  'resolution.reason.unread': REASON,

  // --- the guide -----------------------------------------------------------

  'guide.title': { mode: 'verbatim', maxCols: WIDTH.HEADER_TITLE },
  'guide.keys': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  'guide.tariffs': { mode: 'verbatim', maxCols: WIDTH.TEXT },
  /** Rows 19-20, with 21-22 free before the rule. */
  'guide.notice': { mode: 'wrap', maxCols: WIDTH.TEXT, maxLines: 4 },

  /** What a key does, printed after its name and a run of dots that fill the
   * first 13 columns. The key names are legends on the Minitel's own keyboard
   * and are not in the catalogs at all. */
  'guide.key.sommaire': { mode: 'verbatim', maxCols: WIDTH.GUIDE_GLOSS },
  'guide.key.guide': {
    mode: 'verbatim',
    maxCols: WIDTH.GUIDE_GLOSS,
    sampleValues: { cost: WORST_CASE.costUnits },
  },
  'guide.key.suite': { mode: 'verbatim', maxCols: WIDTH.GUIDE_GLOSS },
  'guide.key.retour': { mode: 'verbatim', maxCols: WIDTH.GUIDE_GLOSS },
  'guide.key.repetition': { mode: 'verbatim', maxCols: WIDTH.GUIDE_GLOSS },
  'guide.key.correction': { mode: 'verbatim', maxCols: WIDTH.GUIDE_GLOSS },
  'guide.key.annulation': { mode: 'verbatim', maxCols: WIDTH.GUIDE_GLOSS },
  'guide.key.envoi': { mode: 'verbatim', maxCols: WIDTH.GUIDE_GLOSS },

  /** One cell of the tariff table. Two have to share a row, so each gets
   * half of it; `tariffRows()` pads the left column to the widest plus a
   * blank rather than to a number typed in here. */
  'tariff.read': TARIFF,
  'tariff.message': TARIFF,
  'tariff.correction': TARIFF,
  'tariff.annulation': TARIFF,
  'tariff.intervention': TARIFF,

  // --- the hint row --------------------------------------------------------

  /** Row 24, cut at `COLS - 1` by `hint()`. */
  'hint.sommaire': HINT,
  'hint.bulletin': {
    mode: 'verbatim',
    maxCols: WIDTH.TEXT,
    sampleValues: { amount: WORST_CASE.cost },
  },
  'hint.bulletin.empty': HINT,
  'hint.case.open': {
    mode: 'verbatim',
    maxCols: WIDTH.TEXT,
    sampleValues: {
      correction: WORST_CASE.costUnits,
      annul: WORST_CASE.costUnits,
    },
  },
  'hint.case.closed': HINT,
  'hint.case.empty': HINT,
  'hint.journal': HINT,
  'hint.mailbox': HINT,
  'hint.form.send': HINT,
  'hint.form.confirm': HINT,
  'hint.form.transmit': HINT,
  'hint.resolution': HINT,
  'hint.sommaireOnly': HINT,
  'hint.guide': HINT,
  'hint.unknownCase': HINT,

  // --- the service row -----------------------------------------------------

  /** `WHAT  -N MN`: the frame, with the deed and the price nested in it. */
  'status.charged': {
    mode: 'verbatim',
    maxCols: WIDTH.SERVICE_MESSAGE,
    sampleValues: { what: WORST_CASE.deed, amount: WORST_CASE.cost },
  },
  'status.consulted': {
    mode: 'verbatim',
    maxCols: WIDTH.SERVICE_MESSAGE,
    sampleValues: { ref: WORST_CASE.ref },
  },
  'status.issueClosed': {
    mode: 'verbatim',
    maxCols: WIDTH.SERVICE_MESSAGE,
    // The longer branch: a new page carrying the subscriber's name adds a word.
    sampleValues: { issue: WORST_CASE.issue, named: 'yes' },
  },
  'status.repeated': SERVICE_MESSAGE,
  'status.noEffect': SERVICE_MESSAGE,
  'status.done.message': SERVICE_MESSAGE,
  'status.done.correction': SERVICE_MESSAGE,
  'status.done.annulation': SERVICE_MESSAGE,
  'status.done.intervention': SERVICE_MESSAGE,
  'status.done.guide': SERVICE_MESSAGE,
  'status.refusal.units': SERVICE_MESSAGE,
  'status.refusal.unknownRef': SERVICE_MESSAGE,
  'status.refusal.caseClosed': SERVICE_MESSAGE,
  'status.refusal.empty': SERVICE_MESSAGE,
  'status.refusal.alreadyAnnulled': SERVICE_MESSAGE,

  // --- errors --------------------------------------------------------------

  /** The header tag on a page whose reference is gone, cut at 9. */
  'error.title': { mode: 'verbatim', maxCols: WIDTH.HEADER_TAG },
  /** The unknown-reference line, one row at row 5. The service row says the
   * same thing in fewer columns (`status.refusal.unknownRef`); that string is
   * not this one. */
  'error.unknownRef': { mode: 'verbatim', maxCols: WIDTH.TEXT },

  // --- the controls under the screen ---------------------------------------

  /** The switcher's visible label, in the control block under the screen:
   * `src/ui/LocaleSetting.tsx`. Off the grid — see
   * {@link MessageConstraint.offGrid}. */
  'setting.language': OFF_GRID,
  /** The language the switcher currently shows. A `select`, so there is one
   * branch per code, and `check.ts` renders it once per member of `LOCALES`
   * because each catalog is longest under a different code. */
  'setting.language.name': { ...OFF_GRID, sampleValues: { code: 'fr' } },
  /** The switcher's accessible name — the state plus what a press does, read
   * aloud and never printed. */
  'setting.language.control': { ...OFF_GRID, sampleValues: { code: 'en' } },
  /** The display-speed setting beside it, same block, same reasoning. */
  'setting.display': OFF_GRID,
  'setting.display.value': { ...OFF_GRID, sampleValues: { on: 'yes' } },

  /** Accessible names for the overlaid kit components and the form zones.
   * Announced, never printed, so they keep their accents and claim no
   * columns — `src/App.tsx` passes them straight from `t()`. */
  'aria.menu.index': OFF_GRID,
  'aria.menu.bulletin': OFF_GRID,
  'aria.menu.case': OFF_GRID,
  'aria.menu.mailbox': OFF_GRID,
  'aria.zone.recipient': OFF_GRID,
  'aria.zone.messageBody': OFF_GRID,
  'aria.zone.correctionReason': OFF_GRID,
  'aria.zone.subjectName': OFF_GRID,
  'aria.zone.placeCode': OFF_GRID,

  // --- the content of issue 1 ----------------------------------------------

  /** What a page predicts, nested into `report.offence`. One row on its own. */
  'case.4417.offence': OFFENCE,
  'case.4418.offence': OFFENCE,
  'case.4419.offence': OFFENCE,
  'case.player.offence': OFFENCE,

  /** The narrative of one majority-report screen, under the heading, the rule
   * and (on the first screen) the subject block. Six of the fourteen rows
   * between row 5 and row 18 go to that chrome, so eight are left. */
  'case.4417.report.1': REPORT,
  'case.4417.report.2': REPORT,
  'case.4418.report.1': REPORT,
  'case.4418.report.2': REPORT,
  'case.4419.report.1': REPORT,
  'case.4419.report.2': REPORT,
  'case.player.report': {
    ...REPORT,
    sampleValues: { reads: WORST_CASE.count },
  },

  /** A precog's reading: the whole of rows 5-18 is its own. */
  'case.4417.reading.donna': READING,
  'case.4417.reading.mike': READING,
  'case.4417.reading.jerry': READING,
  'case.4418.reading.donna': READING,
  'case.4418.reading.mike': READING,
  'case.4418.reading.jerry': READING,
  'case.4419.reading.donna': READING,
  'case.4419.reading.mike': READING,
  'case.4419.reading.jerry': READING,
  'case.player.reading.donna': READING,
  'case.player.reading.mike': READING,
  'case.player.reading.jerry': READING,

  /** One line of the amendment trail. Fourteen rows hold the whole rubric, so
   * two each is what four amendments can claim without pushing the last off. */
  'case.4418.amendment.2': AMENDMENT,
  'case.4418.amendment.3': AMENDMENT,
  'case.4419.amendment.2': AMENDMENT,
  'case.player.amendment.1': AMENDMENT,
  /** The amendment a published correction adds to the page it contests. */
  'amendment.correction': {
    ...AMENDMENT,
    sampleValues: { version: WORST_CASE.version, actor: WORST_CASE.actor },
  },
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
