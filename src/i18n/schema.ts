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
 *    is an excess property. `pnpm run build` is the parity check; nothing here
 *    has to be remembered.
 * 2. **The two modes are the two render helpers.** `wrap` is what `prose()`
 *    does (`src/ui/format.ts:205`) — fold, then word-wrap at a width, over
 *    several rows. `verbatim` is what `verbatim()` does
 *    (`src/ui/format.ts:217`) — fold, then cut to one row that keeps its
 *    shape. Choosing a mode here names which of those two a string goes
 *    through today; it does not invent a third policy.
 * 3. **Widths are derived, not typed in — and not typed in here either.** The
 *    page size comes from the kit and every budget is computed from
 *    `src/ui/layout.ts`, the same module the renderer draws with. If a page
 *    moves a column, the number to change is there, once, and both the page
 *    and this manifest move with it.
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
import { GEOMETRY, type Geometry, SCREEN, widthsOf } from '../ui/layout';

import type { MessageId, TranslationValues } from './index';

/** Columns a message gets when nothing narrower applies: the full page. */
export const DEFAULT_MAX_COLS = SCREEN.cols;

/**
 * Rows a wrapped block gets when its entry does not say.
 *
 * The tallest prose block any page draws is the dossier body — rows 5 to 18
 * inclusive, `src/ui/pages.ts:351` — so fourteen rows is the most a message
 * can claim anywhere today without being given its own budget.
 */
export const DEFAULT_MAX_LINES = 14;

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
 * The manifest for one page geometry.
 *
 * `catalogSchema` below is this at the geometry the renderer draws at. It is a
 * function so that a test — or a layout change under consideration — can ask
 * "what would every message have to fit if a column moved?" by passing a
 * different {@link Geometry}, with no mocking and no second table.
 */
export function createCatalogSchema(
  geometry: Geometry = GEOMETRY,
): Readonly<Record<MessageId, MessageConstraint>> {
  const WIDTH = widthsOf(geometry);

  /**
   * Shorthands for the boxes several ids share.
   *
   * A family of messages printed in the same slot by the same call — thirteen
   * resolution reasons, fifteen hint rows, twelve precog readings — has one box,
   * not thirteen copies of it. Naming it once means the box is changed once, and
   * an entry that deviates is visibly deviating.
   *
   * Note what is *not* shared: two ids that happen to hold the same word in
   * French but land in different slots get their own entry, because binding both
   * to the tighter of the two slots is how a translation ends up abbreviated on
   * a screen that had room for it. `menu.state.prevented` is `AVERTED` because
   * the bulletin row has eight columns for it; `row.case.state.prevented` is
   * `PREVENTED`, because that row does not.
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

  const HEADER_TITLE: MessageConstraint = {
    mode: 'verbatim',
    maxCols: WIDTH.HEADER_TITLE,
  };

  const TEXT_ROW: MessageConstraint = { mode: 'verbatim', maxCols: WIDTH.TEXT };

  const MENU_ITEM: MessageConstraint = {
    mode: 'verbatim',
    maxCols: WIDTH.MENU_LABEL,
  };

  const MENU_ITEM_PRICED: MessageConstraint = {
    ...MENU_ITEM,
    sampleValues: { cost: WORST_CASE.costUnits },
  };

  /** A key legend's gloss in the guide; the name and its dots fill the first 13. */
  const GUIDE_GLOSS: MessageConstraint = {
    mode: 'verbatim',
    maxCols: WIDTH.GUIDE_GLOSS,
  };

  /** A published access-log line, indented one column under its stamp. */
  const LOG_LINE: MessageConstraint = {
    mode: 'verbatim',
    maxCols: WIDTH.INDENTED,
    sampleValues: { actor: WORST_CASE.actor },
  };

  const OFF_GRID: MessageConstraint = { mode: 'verbatim', offGrid: true };

  /**
   * A status word padded to nine columns before whatever follows it.
   *
   * Three slots use this box — the dossier's own row, the summary block on a
   * form, and the resolution page's change row — and each has its own ids, so
   * none of them inherits the eight columns the bulletin menu row imposes.
   */
  const STATE_WORD: MessageConstraint = {
    mode: 'verbatim',
    maxCols: WIDTH.STATE_WORD,
  };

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
  /**
   * Every message, and the box it has to fit in.
   *
   * One entry per id, and one id per place on the screen. That is the whole
   * discipline: an id names a slot, not a word. Two slots that happen to show
   * the same French word have two ids, because the alternative is that the
   * tighter of the two silently sets the budget for both — which is how
   * `PREVENTED` becomes `AVERTED` on a page with eleven free columns.
   *
   * The mode of each entry is how the string is drawn *today*: almost everything
   * the service prints is one folded, cut row at a fixed position, so `verbatim`
   * is the common case and `wrap` is reserved for the block that genuinely
   * reflows. Where a page draws a block in fewer rows than it has, the budget
   * below is the number of rows available before the next occupied row — what
   * would actually collide — and the comment says how many are drawn now.
   */
  const schema: Readonly<Record<MessageId, MessageConstraint>> = {
    // --- the double-size title, row 4 of the index ---------------------------

    /** The only thing the `Title` component draws, and the only id in its slot.
     * Separate from `header.title.index` even though both read «3615 PRÉCOG»:
     * one is a double-size banner — nineteen characters, see
     * {@link WIDTH.TITLE_BANNER} — the other a 28-column header field. */
    'title.service': { mode: 'verbatim', maxCols: WIDTH.TITLE_BANNER },
    'title.home': { mode: 'verbatim', maxCols: WIDTH.TITLE_BANNER },

    // --- the blue header, row 1 ----------------------------------------------

    /** The title field of the header, cut at 28 by `header()`. */
    'header.title.index': HEADER_TITLE,
    'header.title.home': HEADER_TITLE,
    'header.title.bulletin': HEADER_TITLE,
    'header.title.journal': HEADER_TITLE,
    'header.title.mailbox': HEADER_TITLE,
    'header.title.inboxItem': HEADER_TITLE,
    'header.title.sweepstakes': HEADER_TITLE,
    'header.title.kiosque': HEADER_TITLE,
    'header.title.serviceAnnu': HEADER_TITLE,
    'header.title.serviceTaxi': HEADER_TITLE,
    'header.title.serviceFleurs': HEADER_TITLE,
    'header.title.serviceStage': HEADER_TITLE,
    'header.title.unknownCase': HEADER_TITLE,
    'header.title.messageForm': HEADER_TITLE,
    'header.title.correctionForm': HEADER_TITLE,
    'header.title.annulationForm': HEADER_TITLE,
    'header.title.interventionForm': HEADER_TITLE,
    'header.title.resolution': {
      ...HEADER_TITLE,
      sampleValues: { issue: WORST_CASE.issue },
    },
    'header.title.resolutionNone': HEADER_TITLE,
    'header.title.resolutionTutorial': {
      ...HEADER_TITLE,
      sampleValues: { stage: 3 },
    },
    'header.title.guide': HEADER_TITLE,

    /** The tag field of the header, nine columns at the right end of row 1. The
     * balance is printed there on every page that charges for itself. */
    'header.tag.balance': {
      mode: 'verbatim',
      maxCols: WIDTH.HEADER_TAG,
      sampleValues: { count: WORST_CASE.count },
    },
    'header.tag.error': { mode: 'verbatim', maxCols: WIDTH.HEADER_TAG },
    'header.tag.inbox': { mode: 'verbatim', maxCols: WIDTH.HEADER_TAG },
    'header.tag.tutorial': {
      mode: 'verbatim',
      maxCols: WIDTH.HEADER_TAG,
      sampleValues: { stage: 3 },
    },

    // --- a quantity nested into another message ------------------------------

    /** Not a slot of its own: `text()` prints this inside the balance row, a
     * form's cost line, a tariff cell, a hint and the service row's charge.
     * The tightest of those is the tariff cell, which has six columns left
     * after its label — so this stays a number and a unit, and the page that
     * wants «nine minutes» spelled out needs an id in its own slot. */
    'unit.minutes': {
      mode: 'verbatim',
      maxCols: WIDTH.TARIFF_CELL - 13,
      sampleValues: { count: WORST_CASE.costUnits },
    },

    // --- menu items, 35 columns from column 4 --------------------------------

    'menu.item.index.connectPrecog': MENU_ITEM,
    'menu.item.index.bulletin': MENU_ITEM,
    'menu.item.index.journal': MENU_ITEM,
    'menu.item.index.mailbox': MENU_ITEM,
    'menu.item.index.message': MENU_ITEM_PRICED,
    'menu.item.index.close': MENU_ITEM,
    'menu.item.index.guide': MENU_ITEM_PRICED,
    'menu.item.index.guideFree': MENU_ITEM,
    'menu.item.index.kiosque': MENU_ITEM,
    'menu.item.index.skipTutorial': MENU_ITEM,
    'menu.item.kiosque.annu': MENU_ITEM_PRICED,
    'menu.item.kiosque.taxi': MENU_ITEM_PRICED,
    'menu.item.kiosque.fleurs': MENU_ITEM_PRICED,
    'menu.item.kiosque.stage': MENU_ITEM_PRICED,
    'menu.item.kiosque.precog': MENU_ITEM,
    /** The mailbox offers the same action from its own menu. Its own id: the
     * two menus are two slots, and a language that wants the mailbox to say
     * «Reply» should not have to say it on the index as well. */
    'menu.item.mailbox.message': MENU_ITEM_PRICED,
    'menu.item.inbox.sweepstakes': MENU_ITEM,
    'menu.item.inbox.connectPrecog': MENU_ITEM,
    'menu.item.inboxItem.next': MENU_ITEM,
    'menu.item.inboxItem.prev': MENU_ITEM,
    'menu.item.inboxItem.delete': MENU_ITEM,
    'menu.item.inboxItem.back': MENU_ITEM,
    /** The one item of the case menu, row 21. */
    'menu.item.case.intervention': MENU_ITEM_PRICED,

    /** The bulletin's three column headings, row 3: `column(…, 8)`,
     * `column(…, 19)` and what is left of the menu label. */
    'menu.column.ref': { mode: 'verbatim', maxCols: WIDTH.BULLETIN_REF },
    'menu.column.subject': {
      mode: 'verbatim',
      maxCols: WIDTH.BULLETIN_SUBJECT,
    },
    'menu.column.state': { mode: 'verbatim', maxCols: WIDTH.BULLETIN_STATE },

    /** The state of a dossier *in a bulletin row*, where 7 columns of reference
     * and 19 of subject leave eight. The tightest of the four slots that show a
     * state, and the only one that has to abbreviate. */
    'menu.state.pending': { mode: 'verbatim', maxCols: WIDTH.BULLETIN_STATE },
    'menu.state.prevented': { mode: 'verbatim', maxCols: WIDTH.BULLETIN_STATE },
    'menu.state.occurred': { mode: 'verbatim', maxCols: WIDTH.BULLETIN_STATE },

    // --- the index ------------------------------------------------------------

    /** One row under the double-size title, row 6. */
    'row.index.subtitle': TEXT_ROW,
    'row.index.homeSubtitle': TEXT_ROW,
    /** Row 7, left of the balance. See {@link WIDTH.SUBSCRIBER}: the balance is
     * printed flush right and this takes what is left. */
    'row.index.subscriber': {
      mode: 'verbatim',
      maxCols: WIDTH.SUBSCRIBER,
      sampleValues: { name: WORST_CASE.actor },
    },
    /** Row 7, flush right, and the only thing on that row with a fixed end. */
    'row.index.balance': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT,
      sampleValues: { amount: WORST_CASE.balance },
    },
    /** The dossier tally, row 16. `=0` rather than a `(S)` suffix. */
    'row.index.bulletinCount': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT,
      sampleValues: { count: WORST_CASE.count },
    },
    /** The access-log tally, row 17. */
    'row.index.journalCount': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT,
      sampleValues: { count: WORST_CASE.count },
    },
    /** The public-trace warning, drawn on rows 19-20. Rows 21-22 are free before
     * the rule on row 23 (`ROW.RULE`), so four rows is what the page can absorb;
     * two is what it draws. */
    'prose.index.notice': { mode: 'wrap', maxCols: WIDTH.TEXT, maxLines: 4 },

    // --- the bulletin ---------------------------------------------------------

    /** The empty-bulletin notice, one row at row 5. */
    'row.bulletin.empty': TEXT_ROW,
    /** The version and amendment trail under each bulletin row. */
    'row.bulletin.amendments': {
      mode: 'verbatim',
      maxCols: WIDTH.MENU_LABEL,
      sampleValues: { version: WORST_CASE.version, count: WORST_CASE.version },
    },

    // --- a dossier ------------------------------------------------------------

    /** Row 5 of a dossier screen that has no page at this index. */
    'row.case.empty': TEXT_ROW,
    /** The unknown-reference line, one row at row 5. The service row says the
     * same thing in fewer columns (`status.refusal.unknownRef`); that string is
     * not this one, and this is why. */
    'row.case.unknownRef': TEXT_ROW,
    /** The screen's own title, row 3, cut at `WIDTH.TEXT_MARGIN`. */
    'row.case.reportTitle': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT_MARGIN,
      sampleValues: { ref: WORST_CASE.ref, page: 9, total: 9 },
    },
    'row.case.readingTitle': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT_MARGIN,
      // The longer branch: a minority reading says so in its title.
      sampleValues: { ref: WORST_CASE.ref, precog: 'DONNA', dissenting: 'yes' },
    },
    'row.case.amendmentsTitle': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT_MARGIN,
      sampleValues: { ref: WORST_CASE.ref, version: WORST_CASE.version },
    },
    /** The dossier's own status line, row 19. `status` arrives padded to nine
     * so the version starts in the same column whatever the state. */
    'row.case.state': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT,
      sampleValues: {
        status: WORST_CASE.status,
        version: WORST_CASE.version,
        date: WORST_CASE.date,
      },
    },
    'row.case.state.pending': STATE_WORD,
    'row.case.state.prevented': STATE_WORD,
    'row.case.state.occurred': STATE_WORD,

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

    'row.summary.ref': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT_MARGIN,
      sampleValues: { ref: WORST_CASE.ref },
    },
    'row.summary.subject': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT,
      sampleValues: { name: WORST_CASE.name },
    },
    'row.summary.when': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT,
      sampleValues: { date: WORST_CASE.date, place: WORST_CASE.place },
    },
    'row.summary.state': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT,
      sampleValues: { status: WORST_CASE.status, version: WORST_CASE.version },
    },
    'row.summary.state.pending': STATE_WORD,
    'row.summary.state.prevented': STATE_WORD,
    'row.summary.state.occurred': STATE_WORD,

    // --- the access log -------------------------------------------------------

    /** The register subtitle, one row at row 3. */
    'row.journal.subtitle': TEXT_ROW,
    /** The empty-log notice, one row at row 5. */
    'row.journal.empty': TEXT_ROW,
    /** What stands where a case reference would, on a service-level entry. */
    'row.journal.service': TEXT_ROW,
    /** The timestamp and reference of one entry, row 5 + 2n. */
    'row.journal.entry': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT,
      sampleValues: { time: WORST_CASE.date, ref: WORST_CASE.ref },
    },

    /** The published line of an entry, indented one column under its stamp.
     * These are also what the game core stores in `AccessLogEntry.text`. */
    'log.consulte': LOG_LINE,
    'log.correction': LOG_LINE,
    'log.annulation': LOG_LINE,
    'log.intervention': LOG_LINE,
    'log.message': LOG_LINE,

    // --- the mailbox ----------------------------------------------------------

    'row.mailbox.count': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT,
      sampleValues: { count: WORST_CASE.count },
    },
    /** The empty-mailbox notice, one row at row 5. */
    'row.mailbox.empty': TEXT_ROW,
    /** The recipient of a filed message, stopping short of its timestamp. */
    'row.mailbox.to': {
      mode: 'verbatim',
      maxCols: WIDTH.MAILBOX_TO,
      sampleValues: { name: WORST_CASE.recipient },
    },

    // --- the forms ------------------------------------------------------------

    /** One slot on one template, drawn by `formCost()` for all four forms: same
     * call, same row, same 39 columns. Four ids here would be four names for
     * one place, which is the opposite of the rule. */
    'row.form.cost': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT,
      sampleValues: { amount: WORST_CASE.balance },
    },
    /** Likewise one slot: printed one row under the last zone of every form
     * that opens a keyboard (QA `t_ea95c9aa`, D1). */
    'row.form.keyboardHint': TEXT_ROW,

    /** On the same row as its zone, which starts at `COL.MESSAGE_TO`. */
    'form.label.message.recipient': {
      mode: 'verbatim',
      maxCols: WIDTH.ZONE_LABEL,
    },
    'form.label.message.text': TEXT_ROW,
    'form.label.correction.reason': TEXT_ROW,
    'form.label.intervention.name': TEXT_ROW,
    'form.label.intervention.place': TEXT_ROW,
    'form.label.sweepstakes.name': TEXT_ROW,
    'form.label.kiosque.code': TEXT_ROW,
    'form.label.annu.query': TEXT_ROW,
    'form.label.service.place': TEXT_ROW,
    'form.label.service.placeOrName': TEXT_ROW,
    'form.label.service.name': TEXT_ROW,
    'form.label.service.when': TEXT_ROW,
    'row.kiosque.known': TEXT_ROW,
    'row.annu.empty': TEXT_ROW,
    'prose.kiosque.notice': { mode: 'wrap', maxCols: WIDTH.TEXT, maxLines: 3 },
    'prose.service.taxi': { mode: 'wrap', maxCols: WIDTH.TEXT, maxLines: 4 },
    'prose.service.fleurs': { mode: 'wrap', maxCols: WIDTH.TEXT, maxLines: 4 },
    'prose.service.stage': { mode: 'wrap', maxCols: WIDTH.TEXT, maxLines: 4 },
    'row.inbox.creditZero': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT,
      sampleValues: { need: 5 },
    },
    'row.inbox.creditReady': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT,
      sampleValues: { count: 5 },
    },
    'row.inbox.sweepstakesDone': TEXT_ROW,
    'row.inbox.sweepstakesTodo': TEXT_ROW,
    'keycap.open': { mode: 'verbatim', maxCols: 10 },
    'keycap.index': { mode: 'verbatim', maxCols: 10 },
    'keycap.keys': { mode: 'verbatim', maxCols: 10 },
    'keycap.next': { mode: 'verbatim', maxCols: 10 },
    'keycap.back': { mode: 'verbatim', maxCols: 10 },
    'keycap.delete': { mode: 'verbatim', maxCols: 10 },
    'panel.title.vallois': { mode: 'verbatim', maxCols: 34 },
    'panel.title.inboxFull': { mode: 'verbatim', maxCols: 34 },
    'badge.vallois': { mode: 'verbatim', maxCols: 12 },
    'prose.sweepstakes.explain': {
      mode: 'wrap',
      maxCols: WIDTH.TEXT,
      maxLines: 4,
    },

    /** Row 8; row 9 is free before the price on row 10. */
    'prose.message.explain': { mode: 'wrap', maxCols: WIDTH.TEXT, maxLines: 2 },
    'row.message.trace': TEXT_ROW,
    /** The sample log line the form quotes, row 13. */
    'row.message.traceLine': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT_MARGIN,
      sampleValues: { name: WORST_CASE.actor },
    },
    /** Rows 12-14, with row 15 free before the price on row 16. */
    'prose.correction.explain': {
      mode: 'wrap',
      maxCols: WIDTH.TEXT,
      maxLines: 4,
    },
    /** Rows 9-10, with row 11 free before the trace on row 12. */
    'prose.annulation.confirm': {
      mode: 'wrap',
      maxCols: WIDTH.TEXT,
      maxLines: 3,
    },
    /** Rows 12-13, with row 14 free before the price on row 15. */
    'prose.annulation.trace': {
      mode: 'wrap',
      maxCols: WIDTH.TEXT,
      maxLines: 3,
    },
    /** Rows 11-13, with row 14 free before the price on row 15. */
    'prose.intervention.explain': {
      mode: 'wrap',
      maxCols: WIDTH.TEXT,
      maxLines: 4,
    },
    /** Row 17, with row 18 free before the rule. */
    'prose.intervention.trace': {
      mode: 'wrap',
      maxCols: WIDTH.TEXT,
      maxLines: 2,
    },

    // --- the end of an issue --------------------------------------------------

    'row.resolution.none': TEXT_ROW,
    'row.resolution.intro': TEXT_ROW,
    /** The two states a change row names, padded to nine each so the arrow
     * between them stays in one column down the page. */
    'row.resolution.state.pending': STATE_WORD,
    'row.resolution.state.prevented': STATE_WORD,
    'row.resolution.state.occurred': STATE_WORD,
    /** Rows 21-22, the last before the rule. */
    'prose.resolution.named': {
      mode: 'wrap',
      maxCols: WIDTH.TEXT,
      maxLines: 2,
    },
    'prose.resolution.notNamed': {
      mode: 'wrap',
      maxCols: WIDTH.TEXT,
      maxLines: 2,
    },

    /** Why a dossier moved, indented under its row and hard-sliced to two: the
     * third row would land on the next dossier's status line. */
    'prose.resolution.reason.closed': REASON,
    'prose.resolution.reason.prevented': REASON,
    'prose.resolution.reason.witnessed': REASON,
    'prose.resolution.reason.relocated': REASON,
    'prose.resolution.reason.alibi': REASON,
    'prose.resolution.reason.wrongIntervention': REASON,
    'prose.resolution.reason.correctionRejected': REASON,
    'prose.resolution.reason.annulledOccurred': REASON,
    'prose.resolution.reason.noIntervention': REASON,
    'prose.resolution.reason.correctionPublished': REASON,
    'prose.resolution.reason.unfoundedIntervention': REASON,
    'prose.resolution.reason.uncontested': REASON,
    'prose.resolution.reason.annulledPrevented': REASON,
    'prose.resolution.reason.correctionSpread': REASON,
    'prose.resolution.reason.read': REASON,
    'prose.resolution.reason.unread': REASON,

    // --- the guide ------------------------------------------------------------

    'row.guide.keys': TEXT_ROW,
    'row.guide.tariffs': TEXT_ROW,
    /** Rows 19-20, with 21-22 free before the rule. */
    'prose.guide.notice': { mode: 'wrap', maxCols: WIDTH.TEXT, maxLines: 4 },

    /** What a key does, printed after its name and a run of dots that fill the
     * first 13 columns. The key names are legends on the Minitel's own keyboard
     * and are not in the catalogs at all. */
    'guide.key.sommaire': GUIDE_GLOSS,
    'guide.key.guide': {
      ...GUIDE_GLOSS,
      sampleValues: { cost: WORST_CASE.costUnits },
    },
    'guide.key.suite': GUIDE_GLOSS,
    'guide.key.retour': GUIDE_GLOSS,
    'guide.key.repetition': GUIDE_GLOSS,
    'guide.key.correction': GUIDE_GLOSS,
    'guide.key.annulation': GUIDE_GLOSS,
    'guide.key.envoi': GUIDE_GLOSS,

    /** One cell of the tariff table. Two have to share a row, so each gets
     * half of it; `tariffRows()` pads the left column to the widest plus a
     * blank rather than to a number typed in here. */
    'guide.tariff.read': TARIFF,
    'guide.tariff.message': TARIFF,
    'guide.tariff.correction': TARIFF,
    'guide.tariff.annulation': TARIFF,
    'guide.tariff.intervention': TARIFF,

    // --- the hint row, row 24 -------------------------------------------------

    'footer.hint.index': HINT,
    'footer.hint.indexInbox': HINT,
    'footer.hint.indexTutorial': HINT,
    'footer.hint.bulletin': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT,
      sampleValues: { amount: WORST_CASE.cost },
    },
    'footer.hint.bulletinTutorial': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT,
      sampleValues: { amount: WORST_CASE.cost },
    },
    'footer.hint.bulletinEmpty': HINT,
    'footer.hint.caseOpen': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT,
      sampleValues: {
        correction: WORST_CASE.costUnits,
        annul: WORST_CASE.costUnits,
      },
    },
    'footer.hint.caseStage1': HINT,
    'footer.hint.caseStage2': {
      mode: 'verbatim',
      maxCols: WIDTH.TEXT,
      sampleValues: { correction: WORST_CASE.costUnits },
    },
    'footer.hint.caseClosed': HINT,
    'footer.hint.caseEmpty': HINT,
    'footer.hint.unknownCase': HINT,
    'footer.hint.journal': HINT,
    'footer.hint.journalTutorial': HINT,
    'footer.hint.mailbox': HINT,
    'footer.hint.mailboxInbox': HINT,
    'footer.hint.inboxItem': HINT,
    'footer.hint.inboxItemSingle': HINT,
    'footer.hint.kiosque': HINT,
    'footer.hint.formSend': HINT,
    'footer.hint.formConfirm': HINT,
    'footer.hint.formTransmit': HINT,
    'footer.hint.resolution': HINT,
    'footer.hint.resolutionTutorial': HINT,
    'footer.hint.resolutionNone': HINT,
    'footer.hint.guide': HINT,

    // --- the service row, row 0 -----------------------------------------------

    /** The name at the left of the service row, 11 of its 40 columns — and the
     * reason `messageWidth()` hides it when there is a message to print. Its
     * own id: a translation free to be longer here would eat the message, and
     * the header's 28-column title has no such constraint. */
    'status.service': { mode: 'verbatim', maxCols: WIDTH.SERVICE_NAME },
    'status.channel.home': { mode: 'verbatim', maxCols: WIDTH.SERVICE_NAME },
    'status.channel.kiosque': { mode: 'verbatim', maxCols: WIDTH.SERVICE_NAME },
    'status.channel.annu': { mode: 'verbatim', maxCols: WIDTH.SERVICE_NAME },
    'status.channel.taxi': { mode: 'verbatim', maxCols: WIDTH.SERVICE_NAME },
    'status.channel.fleurs': { mode: 'verbatim', maxCols: WIDTH.SERVICE_NAME },
    'status.channel.stage': { mode: 'verbatim', maxCols: WIDTH.SERVICE_NAME },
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
    'status.done.junkCleared': SERVICE_MESSAGE,
    'status.done.sweepstakes': SERVICE_MESSAGE,
    'status.done.annu': SERVICE_MESSAGE,
    'status.done.taxi': SERVICE_MESSAGE,
    'status.done.fleurs': SERVICE_MESSAGE,
    'status.done.stage': SERVICE_MESSAGE,
    'status.refusal.units': SERVICE_MESSAGE,
    'status.refusal.unknownRef': SERVICE_MESSAGE,
    'status.refusal.caseClosed': SERVICE_MESSAGE,
    'status.refusal.empty': SERVICE_MESSAGE,
    'status.refusal.alreadyAnnulled': SERVICE_MESSAGE,

    // --- the controls under the screen, off the grid --------------------------

    /** The switcher's visible label, in the control block under the screen:
     * `src/ui/LocaleSetting.tsx`. Off the grid — see
     * {@link MessageConstraint.offGrid}. */
    'control.language': OFF_GRID,
    /** The language the switcher currently shows. A `select`, so there is one
     * branch per code, and `check.ts` renders it once per member of `LOCALES`
     * because each catalog is longest under a different code. */
    'control.language.name': { ...OFF_GRID, sampleValues: { code: 'fr' } },
    /** The switcher's accessible name — the state plus what a press does, read
     * aloud and never printed. */
    'control.language.aria': { ...OFF_GRID, sampleValues: { code: 'en' } },
    /** The display-speed setting beside it, same block, same reasoning. */
    'control.display': OFF_GRID,
    'control.display.value': { ...OFF_GRID, sampleValues: { on: 'yes' } },

    /** The `?` info page listing all keyboard shortcuts, drawn on the 40x25 grid. */
    'info.title': HEADER_TITLE,
    'info.closeHint': HINT,
    'info.section.minitel': TEXT_ROW,
    'info.section.terminal': TEXT_ROW,
    'info.action.info': { mode: 'verbatim', maxCols: WIDTH.INFO_DESC },
    'info.key.sommaire': { mode: 'verbatim', maxCols: WIDTH.INFO_DESC },
    'info.key.guide': { mode: 'verbatim', maxCols: WIDTH.INFO_DESC },
    'info.key.suite': { mode: 'verbatim', maxCols: WIDTH.INFO_DESC },
    'info.key.retour': { mode: 'verbatim', maxCols: WIDTH.INFO_DESC },
    'info.key.repetition': { mode: 'verbatim', maxCols: WIDTH.INFO_DESC },
    'info.key.correction': { mode: 'verbatim', maxCols: WIDTH.INFO_DESC },
    'info.key.annulation': { mode: 'verbatim', maxCols: WIDTH.INFO_DESC },
    'info.key.envoi': { mode: 'verbatim', maxCols: WIDTH.INFO_DESC },

    /** Accessible names for the screen, the overlaid kit components and the
     * form zones. Announced, never printed, so they keep their accents and
     * claim no columns — `src/App.tsx` passes them straight from `t()`. */
    'aria.screen': OFF_GRID,
    'aria.menu.index': OFF_GRID,
    'aria.menu.bulletin': OFF_GRID,
    'aria.menu.case': OFF_GRID,
    'aria.menu.mailbox': OFF_GRID,
    'aria.zone.recipient': OFF_GRID,
    'aria.zone.messageBody': OFF_GRID,
    'aria.zone.correctionReason': OFF_GRID,
    'aria.zone.subjectName': OFF_GRID,
    'aria.zone.placeCode': OFF_GRID,
    'aria.zone.sweepstakesName': OFF_GRID,
    'aria.zone.kiosqueCode': OFF_GRID,
    'aria.zone.annuQuery': OFF_GRID,
    'aria.zone.serviceTarget': OFF_GRID,
    'aria.zone.serviceWhen': OFF_GRID,
    'aria.menu.kiosque': OFF_GRID,
    'aria.menu.inboxItem': OFF_GRID,

    // --- the fiction of issue 1 -----------------------------------------------

    /** What a page predicts, nested into `report.offence`. One row on its own. */
    'content.4417.offence': OFFENCE,
    'content.4418.offence': OFFENCE,
    'content.4419.offence': OFFENCE,
    'content.player.offence': OFFENCE,

    /** The narrative of one majority-report screen, under the heading, the rule
     * and (on the first screen) the subject block. Six of the fourteen rows
     * between row 5 and row 18 go to that chrome, so eight are left. */
    'content.4417.report.1': REPORT,
    'content.4417.report.2': REPORT,
    'content.4418.report.1': REPORT,
    'content.4418.report.2': REPORT,
    'content.4419.report.1': REPORT,
    'content.4419.report.2': REPORT,
    'content.player.report': {
      ...REPORT,
      sampleValues: { reads: WORST_CASE.count },
    },

    /** A precog's reading: the whole of rows 5-18 is its own. */
    'content.4417.reading.donna': READING,
    'content.4417.reading.mike': READING,
    'content.4417.reading.jerry': READING,
    'content.4418.reading.donna': READING,
    'content.4418.reading.mike': READING,
    'content.4418.reading.jerry': READING,
    'content.4419.reading.donna': READING,
    'content.4419.reading.mike': READING,
    'content.4419.reading.jerry': READING,
    'content.player.reading.donna': READING,
    'content.player.reading.mike': READING,
    'content.player.reading.jerry': READING,

    /** One line of the amendment trail. Fourteen rows hold the whole rubric, so
     * two each is what four amendments can claim without pushing the last off. */
    'content.4418.amendment.2': AMENDMENT,
    'content.4418.amendment.3': AMENDMENT,
    'content.4419.amendment.2': AMENDMENT,
    'content.player.amendment.1': AMENDMENT,
    // --- onboarding directives & dossiers (PC-4410..4412) ---------------------

    'prose.mode.inboxCheck': { mode: 'wrap', maxCols: 36, maxLines: 3 },
    'prose.mode.inboxReady': { mode: 'wrap', maxCols: 36, maxLines: 3 },
    'prose.tutorial.stage1': { mode: 'wrap', maxCols: 36, maxLines: 3 },
    'prose.tutorial.stage2': { mode: 'wrap', maxCols: 36, maxLines: 3 },
    'prose.tutorial.stage3': { mode: 'wrap', maxCols: 36, maxLines: 3 },
    'prose.tutorial.passed': { mode: 'wrap', maxCols: 29, maxLines: 2 },
    'prose.tutorial.handoff': {
      mode: 'wrap',
      maxCols: 29,
      maxLines: 2,
    },
    'prose.tutorial.retry': { mode: 'wrap', maxCols: 29, maxLines: 2 },

    'content.junk1.sender': TEXT_ROW,
    'content.junk1.subject': MENU_ITEM,
    'content.junk1.page.1': READING,
    'content.junk1.page.2': READING,
    'content.junk2.sender': TEXT_ROW,
    'content.junk2.subject': MENU_ITEM,
    'content.junk2.page.1': READING,

    'content.annu.marchand': TEXT_ROW,
    'content.annu.vermeil': TEXT_ROW,
    'content.annu.toussaint': TEXT_ROW,
    'content.annu.bernard': TEXT_ROW,
    'content.annu.lambert': TEXT_ROW,

    'content.4410.offence': OFFENCE,
    'content.4410.report.1': REPORT,
    'content.4410.reading.donna': READING,
    'content.4410.reading.mike': READING,
    'content.4410.reading.jerry': READING,

    'content.4411.offence': OFFENCE,
    'content.4411.report.1': REPORT,
    'content.4411.reading.donna': READING,
    'content.4411.reading.mike': READING,
    'content.4411.reading.jerry': READING,
    'content.4411.amendment.2': AMENDMENT,
    'content.4411.amendment.3': AMENDMENT,

    'content.4412.offence': OFFENCE,
    'content.4412.report.1': REPORT,
    'content.4412.reading.donna': READING,
    'content.4412.reading.mike': READING,
    'content.4412.reading.jerry': READING,
    'content.4412.amendment.2': AMENDMENT,

    /** The amendment a published correction adds to the page it contests. */
    'content.amendment.correction': {
      ...AMENDMENT,
      sampleValues: { version: WORST_CASE.version, actor: WORST_CASE.actor },
    },
  };

  return schema;
}

/** The manifest at the geometry the renderer draws at. */
export const catalogSchema: Readonly<Record<MessageId, MessageConstraint>> =
  createCatalogSchema();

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
