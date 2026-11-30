/**
 * Where things go on the 40x25 page: the one copy.
 *
 * The page renderer (`src/ui/pages.ts`, `src/ui/status.ts`) draws at these
 * rows and columns, and the catalog manifest (`src/i18n/schema.ts`) and the
 * row budgets (`src/i18n/check.ts`) measure translations against the same
 * numbers. Before this file they were two tables — `ROW`/`COL`/
 * `MENU_LABEL_WIDTH` in the renderer and `WIDTH` in the manifest — kept in
 * step by comments naming the line that imposed each one. A page that moved a
 * column changed one of them and not the other, and the width gate went on
 * passing strings the screen could no longer hold.
 *
 * Two rules keep it that way:
 *
 * 1. **Leaf-level and pure.** This imports `videotex-ui` for the page size
 *    and nothing else, so the renderer, the manifest and the checker can all
 *    import it without forming a cycle. Every derived width is a small pure
 *    function of a {@link Geometry}, so a test can ask "what if the menu label
 *    started two columns later?" by passing a modified geometry, with no
 *    module mocking.
 * 2. **A width is derived or it is named, never restated.** `MENU_LABEL` is
 *    `cols - col.MENU_LABEL - 1`; where a number is a renderer choice rather
 *    than a consequence (the header title's 28 columns, the guide's 13 columns
 *    of key legend), it is a named field of {@link Geometry} that the renderer
 *    reads too.
 *
 * The budgets describe the *folded* string — the printer folds to unaccented
 * upper-case ASCII at the render boundary (`fold()`, `src/ui/format.ts`), and
 * folding can make a string longer, so a consumer measures after it.
 */
import { COLS, ROWS } from 'videotex-ui';

/** The page, as the kit draws it. */
export const SCREEN = { cols: COLS, rows: ROWS } as const;

/**
 * Rows shared by the page text and the overlaid components.
 *
 * Every form's input rows stay in the top third of the page (row <= 8 of 25):
 * a phone keyboard covers roughly the bottom half of the viewport, the screen
 * is one fixed block that does not scroll, and a zone below the fold is typed
 * blind. The explanation, the tariff and the public-trace warning go under the
 * zones, where the keyboard may hide them without costing anything.
 */
export const ROW = {
  HEADER: 1,
  SOMMAIRE_TITLE: 4,
  SOMMAIRE_MENU: 9,
  BULLETIN_FIRST: 5,
  BULLETIN_SPACING: 3,
  CASE_MENU: 21,
  MAILBOX_MENU: 21,
  MESSAGE_TO: 3,
  MESSAGE_BODY: 5,
  CORRECTION_FIELD: 4,
  INTERVENTION_NAME: 4,
  INTERVENTION_CODE: 6,
  /** Highest row a form zone may use. See the note above. */
  FORM_FIELD_LIMIT: 8,
  RULE: 23,
  HINT: 24,
} as const;

export const COL = {
  MENU: 0,
  /** Where a menu item's label starts: the kit prints " N " then " " then the label. */
  MENU_LABEL: 4,
  TEXT: 1,
  MESSAGE_TO: 15,
  /** Where the mailbox prints a message's timestamp. */
  MAILBOX_STAMP: 27,
  /** Where the index's double-size banner starts (`Title`, src/App.tsx). */
  TITLE: 2,
} as const;

/** The blue header's two fields, row {@link ROW.HEADER}. */
export const HEADER = {
  /** Columns the title gets, from {@link COL.TEXT}: `verbatim(title, locale, 28)`. */
  TITLE: 28,
  /** Columns the right-hand tag gets, flush right. */
  TAG: 9,
  /** Blank cells between the tag and the right edge. */
  TAG_MARGIN: 1,
} as const;

/** The guide's key legend: `REPETITION . ` is 13 wide, and the gloss starts after it. */
export const GUIDE_GLOSS_COL = 13;

/** The `?` info page's keycap column: `ENTER/F1 ` is 9 wide, and the description starts after it. */
export const INFO_KEY_COLS = 9;

/**
 * The bulletin's first two columns, in characters: the reference and the
 * subject. What is left of the menu label after them and a blank each is the
 * state's.
 */
export const BULLETIN = { REF: 7, NAME: 18 } as const;

/**
 * A status word, padded to this many columns before whatever follows it: the
 * dossier's own row, the summary block on a form, and the resolution page's
 * change row all print one.
 */
export const STATE_COLS = 9;

/** The resolution page's change row: a reference, a padded `from`, then the arrow. */
export const RESOLUTION = { REF: 8, ARROW: ' -> ' } as const;

/**
 * The tariff table's left cell is padded to the widest plus a blank, floored
 * at this many columns, so the French table keeps its shape.
 */
export const TARIFF_PAD_MIN = 16;

/**
 * What the index leaves the subscriber's name beside the balance.
 *
 * The balance is flush right and the name takes what is left; this is what
 * remains beside the longest balance a long session reaches, with room kept in
 * hand. A renderer choice, so named rather than derived.
 */
export const SUBSCRIBER_COLS = 22;

/**
 * The service row (row 0): a margin cell either side of the message, and the
 * folded balance it leaves room for — `999 MIN` at the three-figure balance a
 * long session reaches. `messageWidth()` (`src/ui/status.ts`) is
 * `cols - MARGIN - right.length`.
 */
export const SERVICE = { MARGIN: 2, BALANCE: 7 } as const;

/** Every number the page layout depends on, so a test can pass different ones. */
export interface Geometry {
  readonly cols: number;
  readonly col: { readonly [K in keyof typeof COL]: number };
  readonly header: { readonly [K in keyof typeof HEADER]: number };
  readonly guideGlossCol: number;
  readonly infoKeyCols: number;
  readonly bulletin: { readonly [K in keyof typeof BULLETIN]: number };
  readonly resolution: {
    readonly REF: number;
    readonly ARROW: string;
  };
  readonly stateCols: number;
  readonly tariffPadMin: number;
  readonly subscriberCols: number;
  readonly service: { readonly [K in keyof typeof SERVICE]: number };
}

/** The geometry the renderer draws at. */
export const GEOMETRY: Geometry = {
  cols: SCREEN.cols,
  col: COL,
  header: HEADER,
  guideGlossCol: GUIDE_GLOSS_COL,
  infoKeyCols: INFO_KEY_COLS,
  bulletin: BULLETIN,
  resolution: RESOLUTION,
  stateCols: STATE_COLS,
  tariffPadMin: TARIFF_PAD_MIN,
  subscriberCols: SUBSCRIBER_COLS,
  service: SERVICE,
};

/**
 * The column budgets the pages impose, derived from a geometry.
 *
 * Widths in characters, after folding. Where a page prints at a column other
 * than 0 the budget is `cols` minus that column: `lines()` in `pages.ts` cuts
 * every row to `COLS - col`.
 */
export function widthsOf(g: Geometry) {
  const text = g.cols - g.col.TEXT;
  const indentCol = g.col.TEXT + 1;
  const menuLabel = g.cols - g.col.MENU_LABEL - 1;
  const serviceMessage = g.cols - g.service.MARGIN - g.service.BALANCE;
  return {
    /** Body text at `COL.TEXT`, the commonest field. */
    TEXT: text,
    /** Text at `COL.TEXT` that keeps a blank cell at the right edge. */
    TEXT_MARGIN: text - 1,
    /** An indented block under a heading, with the same blank at the right. */
    INDENTED: g.cols - indentCol - 1,
    /** A case screen's body, printed from column 0. */
    BODY: g.cols,
    /** The blue header's title. */
    HEADER_TITLE: g.header.TITLE,
    /**
     * The index's double-size banner, in characters rather than columns.
     *
     * Every character is two cells wide, so the columns it has at
     * `COL.TITLE` hold half that many characters. Past them the kit wraps the
     * banner onto the row below, where the double height of the overflow
     * covers — and erases — the start of the line it just drew. A budget of
     * {@link HEADER.TITLE} here would pass a translation the screen cannot draw.
     */
    TITLE_BANNER: Math.floor((g.cols - g.col.TITLE) / 2),
    /** The header's right-hand tag. */
    HEADER_TAG: g.header.TAG,
    /** A menu label; the kit prints `" N "` then a blank first. */
    MENU_LABEL: menuLabel,
    /** A label printed left of a form zone on the same row: it stops one
     * column short of `COL.MESSAGE_TO`. */
    ZONE_LABEL: g.col.MESSAGE_TO - g.col.TEXT - 1,
    /** `A:` and its recipient, which stop one column before the timestamp. */
    MAILBOX_TO: g.col.MAILBOX_STAMP - g.col.TEXT - 1,
    /** The subscriber's name on the index. See {@link SUBSCRIBER_COLS}. */
    SUBSCRIBER: g.subscriberCols,
    /** A key legend's gloss in the guide. */
    GUIDE_GLOSS: text - g.guideGlossCol,
    /** A shortcut description on the `?` info page (with a 1-col right margin). */
    INFO_DESC: text - g.infoKeyCols - 1,
    /** One cell of the guide's two-column tariff table: two share a row with
     * a blank between them. */
    TARIFF_CELL: Math.floor((text - 1) / 2),
    /** What the service row gives its message, beside the balance. */
    SERVICE_MESSAGE: serviceMessage,
    /** What the service row gives its own name: the same span, because the
     * name stands there when the service has nothing to say. */
    SERVICE_NAME: serviceMessage,
    /** A status word, padded before whatever follows it. See {@link STATE_COLS}. */
    STATE_WORD: g.stateCols,
    /** The bulletin's reference column heading: the cell, with its blank. */
    BULLETIN_REF: g.bulletin.REF + 1,
    /** The bulletin's subject column heading. */
    BULLETIN_SUBJECT: g.bulletin.NAME + 1,
    /** What is left of the menu label for a state, after the two cells above. */
    BULLETIN_STATE: menuLabel - (g.bulletin.REF + 1) - (g.bulletin.NAME + 1),
  } as const;
}

/** The named budgets. */
export type Widths = ReturnType<typeof widthsOf>;

/** The budgets of the geometry the renderer draws at. */
export const WIDTH: Widths = widthsOf(GEOMETRY);

/** Widest a menu label may be before the kit clips it. */
export const MENU_LABEL_WIDTH = WIDTH.MENU_LABEL;

/**
 * Characters the index's banner can show: nineteen, not thirty-eight.
 *
 * `Title` draws it double-size, so every character is two cells wide
 * (`sizeSpan`, videotex-ui/core/cell) and the 38 columns it has at
 * {@link COL.TITLE} hold half that many characters.
 *
 * Past them the kit does not clip, it *wraps*: the twentieth character lands
 * on row 5, and a double-height character covers the row above it, so the
 * overflow erases the first half of the banner that was just drawn — a
 * twenty-six character title came back as seven. Cutting here is what keeps a
 * longer translation to a shortened title instead of a corrupted one.
 */
export const TITLE_WIDTH = WIDTH.TITLE_BANNER;
