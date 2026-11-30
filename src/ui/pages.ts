/**
 * Page composition for 3615 PRECOG.
 *
 * Every screen is a 40x25 Videotex page built with videotex-ui's `PageBuilder`.
 * These functions are pure: they take a snapshot of the game state and return a
 * `Page`, so they can be tested without a DOM. Anything interactive (menus,
 * input zones, the service row, the function keys) is a kit component laid over
 * the page by src/App.tsx at the rows declared in {@link ROW}.
 *
 * Not a word of the service is written here. Every line comes out of the
 * catalogs through `t()` / `text()` and is then folded and measured by
 * src/ui/format.ts, in that order — fold, then wrap, then pad or fit, because
 * folding changes length. The page functions read `locale.value` (through the
 * defaults of `prose()`, `verbatim()`, `column()` and `FoldingPageBuilder`), so
 * calling {@link buildPage} inside a computed re-draws the whole screen when
 * the reader switches language, with no reload and no second source of truth
 * about which language that is.
 *
 * Two shapes of text, kept apart on purpose:
 *
 * - **Prose** — notices, explanations, precog readings, resolution reasons —
 *   is handed to `prose()` whole and wrapped at the column budget of the place
 *   it lands in. No catalog string is pre-wrapped; a longer English sentence
 *   re-flows instead of overrunning.
 * - **Verbatim** rows — rules, the bulletin's columns, the key legends of the
 *   guide, the DATE/LIEU line of a report — are `verbatim()` or `column()` and
 *   are never re-flowed, because their meaning is in their alignment.
 */
import { COLS, type FunctionKeyName, LAST_ROW, type Page } from 'videotex-ui';

import {
  type AccessLogEntry,
  ALL_CAPABILITIES,
  type Capabilities,
  type CaseViewBlock,
  type CaseViewPage,
  COSTS,
  type DirectoryEntry,
  type Game,
  type InboxItem,
  type Message,
  type PageId,
  type PageRef,
  type PrecogCase,
  type ResolutionReport,
  type ServiceMode,
  SWEEPSTAKES_BONUS_MINUTES,
} from '../game';
import { locale, type MessageId, type TextRef, t, text } from '../i18n';
import {
  checkboxRow,
  dispatchLine,
  framedBox,
  type KeycapItem,
  keycapBar,
  notePanel,
  pageDots,
} from './chrome';
import {
  column,
  FoldingPageBuilder,
  fold,
  minutes,
  prose,
  statusLabel,
  verbatim,
} from './format';
import {
  BULLETIN,
  COL,
  GUIDE_GLOSS_COL,
  HEADER,
  INFO_KEY_COLS,
  MENU_LABEL_WIDTH,
  RESOLUTION,
  ROW,
  STATE_COLS,
  TARIFF_PAD_MIN,
  WIDTH,
} from './layout';
import { SHORTCUTS, type ShortcutEntry } from './shortcuts';

/**
 * Rows a zone's tap box may grow into. Five rows, split around the drawn row.
 *
 * The kit draws a zone one grid row high — 10.7 px on a 375 px phone, against
 * the 44 px the function keys hold (QA `t_ea95c9aa`, D3). 44 px is 4.2 of
 * those rows, so a box that reaches it spans five.
 *
 * Centring those five rows on the zone is what was tried first and backed out:
 * two boxes centred on rows two apart overlap, the zone rendered second wins
 * the overlap, and the only way to separate them is to move the zones five
 * rows apart — which puts the intervention's second zone nine pixels from a
 * landscape keyboard, undoing D1.
 *
 * Growing *away from the neighbour* costs no rows at all. The upper zone of a
 * pair takes the gap row and the rows above it, the lower zone takes the page
 * below (on a form, only text), and a lone zone splits the five evenly. A
 * box's overhang on each side is at most the rows it claims there, so two
 * zones one row apart stay disjoint whatever the cell height is, and every
 * zone draws on exactly the row it drew on before.
 *
 * `src/ui/Field.tsx` turns each entry into the two custom properties the
 * stylesheet reads; `src/App.tsx` hands each zone its own.
 */
export const TOUCH_ROWS = 5;

export const TOUCH = {
  /** Row 3, so three rows above; the gap row 4 carries the `TEXTE:` label. */
  MESSAGE_TO: { touchUp: 3, touchDown: 1 },
  /** Last zone of its form: down over the hint row and the explanation. */
  MESSAGE_BODY: { touchUp: 0, touchDown: 4 },
  /** Alone on its form — nothing to collide with, so centred on its row. */
  CORRECTION_FIELD: { touchUp: 2, touchDown: 2 },
  /** Row 4; the gap row 5 carries the `CODE DE LIEU:` label. */
  INTERVENTION_NAME: { touchUp: 3, touchDown: 1 },
  /** Last zone of its form. */
  INTERVENTION_CODE: { touchUp: 0, touchDown: 4 },
} as const;

/**
 * Printed under the zones of every form that opens the phone keyboard.
 *
 * The on-screen ENVOI key lives below the screen, and a soft keyboard covers
 * it at every phone viewport measured: all eight keys at 375x812, four at
 * 412x915, six at 812x375 (QA t_ea95c9aa, D1). The form is still
 * submittable — the zones carry `enterKeyHint="send"` (src/ui/Field.tsx) and
 * the kit lets Enter through to `FunctionKeys` while a zone has the focus, so
 * the keyboard's own return key is ENVOI — but nothing on screen said so.
 * This line is that fix: the key is reachable, the page now admits which one.
 *
 * It goes directly under the last zone rather than on the hint row at the
 * bottom, because row 24 is itself behind the keyboard at 375x812 and well
 * behind it in landscape, where only about the first nine rows survive.
 *
 * A function rather than a constant: the hint is a sentence about a key, and
 * it is a different sentence in each language.
 */
export function keyboardHintText(): string {
  return verbatim(t('row.form.keyboardHint'), locale.value, WIDTH.TEXT);
}

/** The hint, one row under the form's last input zone. */
function keyboardHint(b: FoldingPageBuilder, lastFieldRow: number): void {
  b.moveTo(lastFieldRow + 1, COL.TEXT).print(keyboardHintText(), {
    fg: 'cyan',
  });
}

/** A menu label: translated, folded, and cut to what the kit will show. */
function menuLabel(ref: TextRef): string {
  return verbatim(text(ref), locale.value, MENU_LABEL_WIDTH);
}

export type SommaireAction =
  | 'CONNECT'
  | 'BULLETIN'
  | 'LOG'
  | 'MAILBOX'
  | 'MESSAGE'
  | 'CLOSE'
  | 'GUIDE'
  | 'KIOSQUE'
  | 'SKIP';

export interface SommaireEntry {
  action: SommaireAction;
  label: string;
}

const LIVE_MODE: ServiceMode = { kind: 'LIVE' };

/** The index menu entries, filtered by active operating mode & capabilities. */
export function sommaireEntries(
  caps: Capabilities = ALL_CAPABILITIES,
  mode: ServiceMode = LIVE_MODE,
  sweepstakesEntered = false,
): SommaireEntry[] {
  const entries: { action: SommaireAction; ref: TextRef }[] = [];
  if (mode.kind === 'INBOX_CHECK') {
    entries.push({
      action: 'CONNECT',
      ref: {
        id: sweepstakesEntered
          ? 'menu.item.index.connectPrecog'
          : 'menu.item.index.dialKiosque',
      },
    });
  }
  if (caps.bulletin) {
    entries.push({
      action: 'BULLETIN',
      ref: { id: 'menu.item.index.bulletin' },
    });
  }
  if (caps.log) {
    entries.push({ action: 'LOG', ref: { id: 'menu.item.index.journal' } });
  }
  if (caps.mailbox) {
    entries.push({ action: 'MAILBOX', ref: { id: 'menu.item.index.mailbox' } });
    if (mode.kind === 'LIVE') {
      entries.push({
        action: 'MESSAGE',
        ref: { id: 'menu.item.index.message', values: { cost: COSTS.MESSAGE } },
      });
    }
  }
  if (caps.bulletin) {
    entries.push({ action: 'CLOSE', ref: { id: 'menu.item.index.close' } });
  }
  if (caps.guide) {
    entries.push({
      action: 'GUIDE',
      ref: caps.guideFree
        ? { id: 'menu.item.index.guideFree' }
        : { id: 'menu.item.index.guide', values: { cost: COSTS.GUIDE } },
    });
  }
  if (caps.kiosque) {
    entries.push({
      action: 'KIOSQUE',
      ref: { id: 'menu.item.index.kiosque' },
    });
  }
  if (mode.kind !== 'LIVE') {
    entries.push({
      action: 'SKIP',
      ref: { id: 'menu.item.index.skipTutorial' },
    });
  }
  return entries.map(({ action, ref }) => ({ action, label: menuLabel(ref) }));
}

export type InboxItemAction = 'NEXT' | 'PREV' | 'DELETE' | 'BACK';

export interface InboxItemMenuEntry {
  action: InboxItemAction;
  label: string;
}

/** Interactive action menu below a Layer 0 inbox flyer (mirrors CASE actions). */
export function inboxItemMenuEntries(
  item: InboxItem | undefined,
  index: number,
): InboxItemMenuEntry[] {
  if (!item) return [];
  const entries: { action: InboxItemAction; ref: TextRef }[] = [];
  if (index + 1 < item.pages.length) {
    entries.push({ action: 'NEXT', ref: { id: 'menu.item.inboxItem.next' } });
  } else if (index > 0) {
    entries.push({ action: 'PREV', ref: { id: 'menu.item.inboxItem.prev' } });
  }
  entries.push(
    { action: 'DELETE', ref: { id: 'menu.item.inboxItem.delete' } },
    { action: 'BACK', ref: { id: 'menu.item.inboxItem.back' } },
  );
  return entries.map(({ action, ref }) => ({ action, label: menuLabel(ref) }));
}

export interface KiosqueEntry {
  target: PageId;
  label: string;
}

/** Known Teletel services listed on the 3615 Kiosque screen. */
export function kiosqueEntries(): KiosqueEntry[] {
  const list: { target: PageId; ref: TextRef }[] = [
    {
      target: 'SERVICE_ANNU',
      ref: { id: 'menu.item.kiosque.annu', values: { cost: COSTS.ANNU } },
    },
    {
      target: 'SERVICE_TAXI',
      ref: { id: 'menu.item.kiosque.taxi', values: { cost: COSTS.TAXI } },
    },
    {
      target: 'SERVICE_FLEURS',
      ref: { id: 'menu.item.kiosque.fleurs', values: { cost: COSTS.FLEURS } },
    },
    {
      target: 'SERVICE_STAGE',
      ref: { id: 'menu.item.kiosque.stage', values: { cost: COSTS.STAGE } },
    },
    { target: 'SOMMAIRE', ref: { id: 'menu.item.kiosque.precog' } },
  ];
  return list.map(({ target, ref }) => ({ target, label: menuLabel(ref) }));
}

/** The index menu labels. Indices match {@link sommaireEntries}. */
export function sommaireItems(
  caps: Capabilities = ALL_CAPABILITIES,
  mode: ServiceMode = LIVE_MODE,
  sweepstakesEntered = false,
): string[] {
  return sommaireEntries(caps, mode, sweepstakesEntered).map((e) => e.label);
}

export type InboxMenuEntry =
  | { kind: 'ITEM'; itemId: string; label: string }
  | { kind: 'SWEEPSTAKES'; label: string };

/** Mailbox menu entries while in Layer 0 (`INBOX_CHECK`) mode — personal mail only. */
export function inboxMenuEntries(
  items: readonly InboxItem[],
  sweepstakesEntered: boolean,
): InboxMenuEntry[] {
  const out: InboxMenuEntry[] = items.map((item) => ({
    kind: 'ITEM',
    itemId: item.id,
    label: menuLabel(item.subject),
  }));
  if (!sweepstakesEntered) {
    out.push({
      kind: 'SWEEPSTAKES',
      label: menuLabel({ id: 'menu.item.inbox.sweepstakes' }),
    });
  }
  return out;
}

export function mailboxItems(): string[] {
  return [
    menuLabel({
      id: 'menu.item.index.message',
      values: { cost: COSTS.MESSAGE },
    }),
  ];
}

/** Case actions that no function key reaches; empty once the dossier is closed. */
export function caseItems(c: PrecogCase | null): string[] {
  if (!c || c.status !== 'PENDING') return [];
  return [
    menuLabel({
      id: 'menu.item.case.intervention',
      values: { cost: COSTS.INTERVENTION },
    }),
  ];
}

/**
 * Bulletin rows, as the Menu component prints them.
 *
 * Three columns that have to line up down the page, so every field is folded
 * before it is padded: `Œ` is one character raw and two printed, and padding
 * the raw value would shift the column by one for that row alone.
 */
export function bulletinItems(cases: readonly PrecogCase[]): string[] {
  const loc = locale.value;
  return cases.map((c) =>
    verbatim(
      `${column(c.id, BULLETIN.REF, loc)} ${column(c.name, BULLETIN.NAME, loc)} ${statusLabel(
        c.status,
        'menu',
      )}`,
      loc,
      MENU_LABEL_WIDTH,
    ),
  );
}

/** Cases the bulletin has room for (6 rows of three lines each). */
export const BULLETIN_CAPACITY = 6;
/** Access-log lines the register page has room for (two rows each). */
const LOG_CAPACITY = 9;
/** Messages the mailbox page has room for (four rows each). */
const MAILBOX_CAPACITY = 4;
/** Dossiers the resolution page has room for (three rows each). */
const RESOLUTION_CAPACITY = 5;

/** Everything a page needs to draw itself. Built from the game signals. */
export interface ScreenModel {
  page: PageRef;
  issue: number;
  units: number;
  playerName: string;
  /** Cases published up to the current issue, clipped to what fits. */
  bulletin: PrecogCase[];
  /** Access log of the current issue, oldest first. */
  log: AccessLogEntry[];
  mailbox: Message[];
  currentCase: PrecogCase | null;
  /** SUITE-reachable screens of the case in view. */
  caseView: CaseViewPage[];
  resolution: ResolutionReport | null;
  mode: ServiceMode;
  capabilities: Capabilities;
  modeNotice: TextRef | null;
  inboxItems: InboxItem[];
  sweepstakesEntered: boolean;
  lastDirectoryQuery: string | null;
  lastDirectoryResults: DirectoryEntry[];
}

/** Snapshot the game signals. Called inside a computed, so it stays reactive. */
export function screenModel(game: Game): ScreenModel {
  const page = game.page.value;
  return {
    page,
    issue: game.issue.value,
    units: game.units.value,
    playerName: game.subscriberName.value,
    bulletin: game.bulletin.value.slice(0, BULLETIN_CAPACITY),
    log: game.currentLog.value,
    mailbox: game.mailbox.value,
    currentCase: game.currentCase.value,
    caseView: page.caseId ? game.caseView(page.caseId) : [],
    resolution: game.lastResolution.value,
    mode: game.mode.value,
    capabilities: game.capabilities.value,
    modeNotice: game.modeNotice.value,
    inboxItems: game.inboxItems.value,
    sweepstakesEntered: game.sweepstakesEntered.value,
    lastDirectoryQuery: game.lastDirectoryQuery.value,
    lastDirectoryResults: game.lastDirectoryResults.value,
  };
}

/** Changes the progressive reveal: navigation redraws, typing does not. */
export function revealKeyOf(game: Game): string {
  const p = game.page.value;
  const m = game.mode.value;
  return [
    p.id,
    p.caseId ?? p.inboxItemId ?? '',
    p.index ?? 0,
    game.issue.value,
    m.kind === 'BRIEFING' ? `${m.kind}:${m.stage}` : m.kind,
    game.repaints.value,
  ].join('|');
}

// --- chrome ----------------------------------------------------------------

function header(b: FoldingPageBuilder, title: string, right: string): void {
  b.fill(ROW.HEADER, 0, 1, COLS, { bg: 'blue' });
  b.moveTo(ROW.HEADER, COL.TEXT).print(
    verbatim(title, b.locale, HEADER.TITLE),
    { fg: 'white', bg: 'blue' },
  );
  const tag = verbatim(right, b.locale, HEADER.TAG);
  b.moveTo(ROW.HEADER, COLS - HEADER.TAG_MARGIN - tag.length).print(tag, {
    fg: 'yellow',
    bg: 'blue',
  });
}

function issueTag(m: ScreenModel): string {
  if (m.mode.kind === 'INBOX_CHECK') return t('header.tag.inbox');
  if (m.mode.kind === 'BRIEFING') {
    return text({ id: 'header.tag.tutorial', values: { stage: m.mode.stage } });
  }
  return `N.${m.issue}`;
}

function keycapHint(b: FoldingPageBuilder, items: readonly KeycapItem[]): void {
  b.moveTo(ROW.RULE, 0).print('-'.repeat(COLS), { fg: 'blue' });
  keycapBar(b, ROW.HINT, items);
}

function hint(
  b: FoldingPageBuilder,
  ref: TextRef,
  fg: 'cyan' | 'yellow' = 'cyan',
): void {
  b.moveTo(ROW.RULE, 0).print('-'.repeat(COLS), { fg: 'blue' });
  b.moveTo(ROW.HINT, 0).print(verbatim(text(ref), b.locale, WIDTH.TEXT), {
    fg,
  });
}

/** Prints lines from `top`, dropping anything that would fall off the page. */
function lines(
  b: FoldingPageBuilder,
  top: number,
  col: number,
  text: readonly string[],
  attrs?: Parameters<FoldingPageBuilder['print']>[1],
  limit = LAST_ROW,
): number {
  let row = top;
  for (const line of text) {
    if (row > limit) break;
    const printable = verbatim(line, b.locale, COLS - col);
    if (printable.length > 0) b.moveTo(row, col).print(printable, attrs);
    row += 1;
  }
  return row;
}

/**
 * Flatten the blocks of a case screen into rows.
 *
 * This is where the prose/verbatim distinction earns its keep: a `prose` block
 * is folded and re-wrapped to the width it has been given, a `verbatim` one is
 * folded and cut, and a `rule` is drawn to the width rather than carried in a
 * catalog as forty hyphens that a translator could shorten.
 */
function blockRows(blocks: readonly CaseViewBlock[], width: number): string[] {
  const loc = locale.value;
  const out: string[] = [];
  for (const block of blocks) {
    switch (block.mode) {
      case 'prose':
        out.push(...prose(text(block.text), loc, width));
        break;
      case 'verbatim':
        out.push(verbatim(text(block.text), loc, width));
        break;
      case 'rule':
        out.push('-'.repeat(width));
        break;
      case 'blank':
        out.push(' ');
        break;
    }
  }
  return out;
}

function caseSummary(b: FoldingPageBuilder, c: PrecogCase, top: number): void {
  const loc = b.locale;
  b.moveTo(top, COL.TEXT).print(
    verbatim(
      text({ id: 'row.summary.ref', values: { ref: c.id } }),
      loc,
      WIDTH.TEXT_MARGIN,
    ),
    { fg: 'yellow' },
  );
  b.moveTo(top + 1, COL.TEXT).print(
    verbatim(
      text({ id: 'row.summary.subject', values: { name: c.name } }),
      loc,
      WIDTH.TEXT,
    ),
  );
  b.moveTo(top + 2, COL.TEXT).print(
    verbatim(
      text({
        id: 'row.summary.when',
        values: { date: c.datetime, place: c.place },
      }),
      loc,
      WIDTH.TEXT,
    ),
  );
  b.moveTo(top + 3, COL.TEXT).print(
    verbatim(
      text({
        id: 'row.summary.state',
        // Padded before it is interpolated, so VERSION starts in the same
        // column whichever status the dossier is in.
        values: {
          status: column(statusLabel(c.status, 'summary'), STATE_COLS, loc),
          version: c.version,
        },
      }),
      loc,
      WIDTH.TEXT,
    ),
    { fg: 'green' },
  );
}

/** Printed where a case is expected but the reference is gone. */
function unknownCase(b: FoldingPageBuilder, title: TextRef): Page {
  header(b, text(title), text({ id: 'header.tag.error' }));
  b.moveTo(5, COL.TEXT).print(
    verbatim(t('row.case.unknownRef'), b.locale, WIDTH.TEXT),
    { fg: 'red' },
  );
  hint(b, { id: 'footer.hint.unknownCase' });
  return b.build();
}

// --- pages -----------------------------------------------------------------

function sommaire(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  const isHome = m.mode.kind === 'INBOX_CHECK';
  header(
    b,
    t(isHome ? 'header.title.home' : 'header.title.index'),
    issueTag(m),
  );
  // Rows 3-4 carry the double-size Title component.
  b.moveTo(6, COL.TEXT).print(
    verbatim(
      t(isHome ? 'row.index.homeSubtitle' : 'row.index.subtitle'),
      loc,
      WIDTH.TEXT,
    ),
    { fg: 'cyan' },
  );
  // The balance is printed flush right and the name is cut at whatever is
  // left, so a longer word for "subscriber" — or a four-figure balance —
  // eats into the name rather than colliding with the figure beside it.
  const balance = verbatim(
    text({ id: 'row.index.balance', values: { amount: minutes(m.units) } }),
    loc,
    WIDTH.TEXT,
  );
  b.moveTo(7, COL.TEXT).print(
    verbatim(
      text({ id: 'row.index.subscriber', values: { name: m.playerName } }),
      loc,
      WIDTH.TEXT - balance.length - 1,
    ),
  );
  b.moveTo(7, COLS - balance.length).print(balance, { fg: 'yellow' });
  // Rows 9-15 carry the Menu component.
  const tallyRow = m.mode.kind === 'BRIEFING' ? 15 : 16;
  if (m.capabilities.bulletin) {
    b.moveTo(tallyRow, COL.TEXT).print(
      verbatim(
        text({
          id: 'row.index.bulletinCount',
          values: { count: m.bulletin.length },
        }),
        loc,
        WIDTH.TEXT,
      ),
      { fg: 'green' },
    );
  }
  if (m.capabilities.log) {
    b.moveTo(tallyRow + 1, COL.TEXT).print(
      verbatim(
        text({ id: 'row.index.journalCount', values: { count: m.log.length } }),
        loc,
        WIDTH.TEXT,
      ),
      {
        fg:
          m.mode.kind === 'BRIEFING' && m.mode.stage === 3 ? 'yellow' : 'green',
      },
    );
  }
  if (m.modeNotice) {
    const panelTitle =
      m.mode.kind === 'INBOX_CHECK'
        ? t('panel.title.inboxFull')
        : t('panel.title.vallois');
    notePanel(b, 18, 5, panelTitle, text(m.modeNotice), {
      borderFg: m.mode.kind === 'INBOX_CHECK' ? 'magenta' : 'cyan',
      titleFg: 'yellow',
      bodyFg: 'white',
    });
  } else {
    lines(b, 19, COL.TEXT, prose(t('prose.index.notice'), loc, WIDTH.TEXT), {
      fg: 'magenta',
    });
  }
  hint(
    b,
    m.mode.kind === 'INBOX_CHECK'
      ? { id: 'footer.hint.indexInbox' }
      : m.mode.kind === 'BRIEFING'
        ? { id: 'footer.hint.indexTutorial' }
        : { id: 'footer.hint.index' },
  );
  return b.build();
}

function bulletin(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  header(b, t('header.title.bulletin'), issueTag(m));
  if (m.bulletin.length === 0) {
    b.moveTo(5, COL.TEXT).print(
      verbatim(t('row.bulletin.empty'), loc, WIDTH.TEXT),
    );
    hint(b, { id: 'footer.hint.bulletinEmpty' });
    return b.build();
  }
  b.moveTo(3, COL.MENU_LABEL).print(
    verbatim(
      `${column(t('menu.column.ref'), WIDTH.BULLETIN_REF, loc)}${column(t('menu.column.subject'), WIDTH.BULLETIN_SUBJECT, loc)}${t(
        'menu.column.state',
      )}`,
      loc,
      MENU_LABEL_WIDTH,
    ),
    { fg: 'cyan' },
  );
  m.bulletin.forEach((c, i) => {
    // Row BULLETIN_FIRST + i * 3 is the Menu item itself.
    const row = ROW.BULLETIN_FIRST + i * ROW.BULLETIN_SPACING;
    b.moveTo(row + 1, COL.MENU_LABEL).print(
      verbatim(`${c.datetime}  ${c.place}`, loc, MENU_LABEL_WIDTH),
      { fg: 'white' },
    );
    b.moveTo(row + 2, COL.MENU_LABEL).print(
      verbatim(
        text({
          id: 'row.bulletin.amendments',
          values: { version: c.version, count: c.amendments.length },
        }),
        loc,
        MENU_LABEL_WIDTH,
      ),
      { fg: c.amendments.length > 0 ? 'magenta' : 'green' },
    );
  });
  const readAmount: TextRef = {
    id: 'unit.minutes',
    values: { count: COSTS.READ_CASE },
  };
  if (m.mode.kind !== 'LIVE' && !m.capabilities.log) {
    hint(b, {
      id: 'footer.hint.bulletinTutorial',
      values: { amount: readAmount },
    });
  } else {
    hint(
      b,
      {
        id: 'footer.hint.bulletin',
        values: { amount: readAmount },
      },
      m.mode.kind === 'BRIEFING' && m.mode.stage === 3 ? 'yellow' : 'cyan',
    );
  }
  return b.build();
}

function casePage(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  const c = m.currentCase;
  if (!c) return unknownCase(b, { id: 'header.title.unknownCase' });
  const index = Math.min(m.page.index ?? 0, Math.max(0, m.caseView.length - 1));
  const view = m.caseView[index];
  header(b, c.id, `${index + 1}/${Math.max(1, m.caseView.length)}`);
  if (!view) {
    b.moveTo(5, COL.TEXT).print(verbatim(t('row.case.empty'), loc, WIDTH.TEXT));
    hint(b, { id: 'footer.hint.caseEmpty' });
    return b.build();
  }
  b.moveTo(3, COL.TEXT).print(
    verbatim(text(view.title), loc, WIDTH.TEXT_MARGIN),
    {
      fg: 'yellow',
    },
  );
  lines(b, 5, 0, blockRows(view.body, COLS), undefined, 18);
  b.moveTo(19, COL.TEXT).print(
    verbatim(
      text({
        id: 'row.case.state',
        values: {
          status: column(statusLabel(c.status, 'case'), STATE_COLS, loc),
          version: c.version,
          date: c.datetime,
        },
      }),
      loc,
      WIDTH.TEXT,
    ),
    { fg: 'green' },
  );
  // Row CASE_MENU carries the Menu component when the dossier is open.
  if (c.status !== 'PENDING') {
    hint(b, { id: 'footer.hint.caseClosed' });
  } else if (!m.capabilities.correction && !m.capabilities.annulation) {
    hint(b, { id: 'footer.hint.caseStage1' });
  } else if (m.capabilities.correction && !m.capabilities.annulation) {
    hint(
      b,
      {
        id: 'footer.hint.caseStage2',
        values: { correction: COSTS.CORRECTION },
      },
      'yellow',
    );
  } else {
    hint(
      b,
      {
        id: 'footer.hint.caseOpen',
        values: { correction: COSTS.CORRECTION, annul: COSTS.ANNULATION },
      },
      m.mode.kind === 'BRIEFING' && m.mode.stage === 3 ? 'yellow' : 'cyan',
    );
  }
  return b.build();
}

function logPage(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  header(b, t('header.title.journal'), issueTag(m));
  b.moveTo(3, COL.TEXT).print(
    verbatim(t('row.journal.subtitle'), loc, WIDTH.TEXT),
    { fg: 'cyan' },
  );
  const logHint: TextRef = m.capabilities.mailbox
    ? { id: 'footer.hint.journal' }
    : { id: 'footer.hint.journalTutorial' };
  if (m.log.length === 0) {
    b.moveTo(5, COL.TEXT).print(
      verbatim(t('row.journal.empty'), loc, WIDTH.TEXT),
    );
    hint(b, logHint);
    return b.build();
  }
  const shown = m.log.slice(-LOG_CAPACITY);
  shown.forEach((entry, i) => {
    const row = 5 + i * 2;
    b.moveTo(row, COL.TEXT).print(
      verbatim(
        text({
          id: 'row.journal.entry',
          values: {
            time: entry.timestamp,
            ref: entry.caseId ?? t('row.journal.service'),
          },
        }),
        loc,
        WIDTH.TEXT,
      ),
      { fg: 'cyan' },
    );
    b.moveTo(row + 1, COL.TEXT + 1).print(
      verbatim(text(entry.text), loc, WIDTH.INDENTED),
    );
  });
  hint(b, logHint);
  return b.build();
}

function mailbox(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  header(b, t('header.title.mailbox'), issueTag(m));
  if (m.mode.kind === 'INBOX_CHECK') {
    const ready = m.units >= SWEEPSTAKES_BONUS_MINUTES;
    checkboxRow(
      b,
      3,
      COL.TEXT,
      ready,
      ready
        ? text({ id: 'row.inbox.creditReady', values: { count: m.units } })
        : text({
            id: 'row.inbox.creditZero',
            values: { need: SWEEPSTAKES_BONUS_MINUTES },
          }),
      WIDTH.TEXT,
    );
    checkboxRow(
      b,
      4,
      COL.TEXT,
      m.sweepstakesEntered,
      t(
        m.sweepstakesEntered
          ? 'row.inbox.sweepstakesDone'
          : 'row.inbox.sweepstakesTodo',
      ),
      WIDTH.TEXT,
    );
    // Rows 7.. carry the inbox Menu component.
    keycapHint(b, [
      { key: 'ENVOI', label: t('keycap.open'), bg: 'cyan' },
      { key: 'SOMMAIRE', label: t('keycap.index'), bg: 'white' },
      { key: '?', label: t('keycap.keys'), bg: 'yellow' },
    ]);
    return b.build();
  }
  b.moveTo(3, COL.TEXT).print(
    verbatim(
      text({ id: 'row.mailbox.count', values: { count: m.mailbox.length } }),
      loc,
      WIDTH.TEXT,
    ),
    { fg: 'cyan' },
  );
  if (m.mailbox.length === 0) {
    b.moveTo(5, COL.TEXT).print(
      verbatim(t('row.mailbox.empty'), loc, WIDTH.TEXT),
    );
  } else {
    m.mailbox.slice(-MAILBOX_CAPACITY).forEach((msg, i) => {
      const row = 5 + i * 4;
      b.moveTo(row, COL.TEXT).print(
        verbatim(
          text({ id: 'row.mailbox.to', values: { name: msg.to } }),
          loc,
          COL.MAILBOX_STAMP - COL.TEXT - 1,
        ),
        { fg: 'yellow' },
      );
      b.moveTo(row, COL.MAILBOX_STAMP).print(b.fold(msg.timestamp), {
        fg: 'cyan',
      });
      // The body is what the subscriber typed: never translated, only wrapped.
      lines(
        b,
        row + 1,
        COL.TEXT + 1,
        prose(msg.body, loc, WIDTH.INDENTED).slice(0, 2),
      );
    });
  }
  // Row MAILBOX_MENU carries the Menu component.
  hint(b, { id: 'footer.hint.mailbox' });
  return b.build();
}

function inboxItemPage(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  const item = m.inboxItems.find((x) => x.id === m.page.inboxItemId);
  if (!item) return unknownCase(b, { id: 'header.title.inboxItem' });
  const index = Math.min(m.page.index ?? 0, Math.max(0, item.pages.length - 1));
  const dots = pageDots(index, item.pages.length);
  header(b, t('header.title.inboxItem'), `${index + 1}/${item.pages.length}`);

  // Framed promotional flyer box (rows 3..16), keeping ad copy pure diegetic text.
  framedBox(b, 3, 0, COLS, 14, { borderFg: 'magenta', bannerBg: 'magenta' });
  const innerWidth = COLS - 4;
  b.moveTo(4, 2).print(
    verbatim(text(item.sender), loc, innerWidth - dots.length - 1),
    { fg: 'yellow', bg: 'magenta' },
  );
  b.moveTo(4, COLS - 2 - dots.length).print(dots, {
    fg: 'white',
    bg: 'magenta',
  });
  b.moveTo(6, 2).print(verbatim(text(item.subject), loc, innerWidth), {
    fg: 'cyan',
  });
  const body = item.pages[index];
  if (body) {
    lines(b, 8, 2, prose(text(body), loc, innerWidth), undefined, 15);
  }

  // Rows 18..20 carry the interactive Menu component (`inboxItemMenuEntries`).
  const keycaps: KeycapItem[] =
    item.pages.length > 1
      ? [
          { key: 'SUITE', label: t('keycap.next'), bg: 'cyan' },
          { key: 'ANNUL.', label: t('keycap.delete'), bg: 'yellow' },
          { key: 'RETOUR', label: t('keycap.back'), bg: 'white' },
        ]
      : [
          { key: 'ANNUL.', label: t('keycap.delete'), bg: 'yellow' },
          { key: 'RETOUR', label: t('keycap.back'), bg: 'white' },
        ];
  keycapHint(b, keycaps);
  return b.build();
}

function sweepstakesPage(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  header(b, t('header.title.sweepstakes'), issueTag(m));
  b.moveTo(ROW.CORRECTION_FIELD - 1, COL.TEXT).print(
    verbatim(t('form.label.sweepstakes.name'), loc, WIDTH.TEXT),
  );
  keyboardHint(b, ROW.CORRECTION_FIELD);
  lines(
    b,
    8,
    COL.TEXT,
    prose(t('prose.sweepstakes.explain'), loc, WIDTH.TEXT),
    { fg: 'cyan' },
    12,
  );
  hint(b, { id: 'footer.hint.formConfirm' }, 'yellow');
  return b.build();
}

function kiosquePage(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  header(b, t('header.title.kiosque'), b.fold(minutes(m.units)));
  b.moveTo(ROW.CORRECTION_FIELD - 1, COL.TEXT).print(
    verbatim(t('form.label.kiosque.code'), loc, WIDTH.TEXT),
  );
  keyboardHint(b, ROW.CORRECTION_FIELD);
  b.moveTo(7, COL.TEXT).print(
    verbatim(t('row.kiosque.known'), loc, WIDTH.TEXT),
    { fg: 'cyan' },
  );
  // Rows 9..13 carry the Kiosque Menu component.
  lines(
    b,
    16,
    COL.TEXT,
    prose(t('prose.kiosque.notice'), loc, WIDTH.TEXT),
    { fg: 'green' },
    19,
  );
  hint(b, { id: 'footer.hint.kiosque' });
  return b.build();
}

function serviceAnnuPage(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  header(b, t('header.title.serviceAnnu'), b.fold(minutes(m.units)));
  b.moveTo(ROW.CORRECTION_FIELD - 1, COL.TEXT).print(
    verbatim(t('form.label.annu.query'), loc, WIDTH.TEXT),
  );
  keyboardHint(b, ROW.CORRECTION_FIELD);
  cost(b, 7, COSTS.ANNU);
  if (m.lastDirectoryQuery !== null) {
    if (m.lastDirectoryResults.length === 0) {
      b.moveTo(9, COL.TEXT).print(
        verbatim(t('row.annu.empty'), loc, WIDTH.TEXT),
        { fg: 'yellow' },
      );
    } else {
      m.lastDirectoryResults.slice(0, 3).forEach((entry, i) => {
        const row = 9 + i * 4;
        b.moveTo(row, COL.TEXT).print(verbatim(entry.name, loc, WIDTH.TEXT), {
          fg: 'yellow',
        });
        b.moveTo(row + 1, COL.TEXT).print(
          verbatim(entry.place, loc, WIDTH.TEXT),
          { fg: 'cyan' },
        );
        b.moveTo(row + 2, COL.TEXT).print(
          verbatim(text(entry.occupation), loc, WIDTH.TEXT),
        );
      });
    }
  }
  hint(b, { id: 'footer.hint.formSend' });
  return b.build();
}

function worldServicePage(
  service: 'TAXI' | 'FLEURS' | 'STAGE',
  m: ScreenModel,
  b: FoldingPageBuilder,
): Page {
  const loc = b.locale;
  const titleId =
    service === 'TAXI'
      ? 'header.title.serviceTaxi'
      : service === 'FLEURS'
        ? 'header.title.serviceFleurs'
        : 'header.title.serviceStage';
  const targetLabelId =
    service === 'TAXI'
      ? 'form.label.service.placeOrName'
      : service === 'FLEURS'
        ? 'form.label.service.place'
        : 'form.label.service.name';
  const explainId =
    service === 'TAXI'
      ? 'prose.service.taxi'
      : service === 'FLEURS'
        ? 'prose.service.fleurs'
        : 'prose.service.stage';

  header(b, t(titleId), b.fold(minutes(m.units)));
  b.moveTo(ROW.INTERVENTION_NAME - 1, COL.TEXT).print(
    verbatim(t(targetLabelId), loc, WIDTH.TEXT),
  );
  b.moveTo(ROW.INTERVENTION_CODE - 1, COL.TEXT).print(
    verbatim(t('form.label.service.when'), loc, WIDTH.TEXT),
  );
  keyboardHint(b, ROW.INTERVENTION_CODE);
  lines(
    b,
    10,
    COL.TEXT,
    prose(t(explainId), loc, WIDTH.TEXT),
    { fg: 'cyan' },
    13,
  );
  cost(b, 15, COSTS[service]);
  lines(
    b,
    17,
    COL.TEXT,
    prose(t('prose.kiosque.notice'), loc, WIDTH.TEXT),
    { fg: 'green' },
    20,
  );
  hint(b, { id: 'footer.hint.formConfirm' });
  return b.build();
}

/** `Coût : N mn`, the one line every form ends its explanation with. */
function cost(b: FoldingPageBuilder, row: number, units: number): void {
  b.moveTo(row, COL.TEXT).print(
    verbatim(
      text({ id: 'row.form.cost', values: { amount: minutes(units) } }),
      b.locale,
      WIDTH.TEXT,
    ),
    { fg: 'yellow' },
  );
}

function messageForm(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  header(b, t('header.title.messageForm'), b.fold(minutes(m.units)));
  // Rows MESSAGE_TO and MESSAGE_BODY carry the InputField components: first
  // on the page, so the phone keyboard cannot cover what is being typed.
  b.moveTo(ROW.MESSAGE_TO, COL.TEXT).print(
    verbatim(
      t('form.label.message.recipient'),
      loc,
      COL.MESSAGE_TO - COL.TEXT - 1,
    ),
  );
  b.moveTo(ROW.MESSAGE_BODY - 1, COL.TEXT).print(
    verbatim(t('form.label.message.text'), loc, WIDTH.TEXT),
  );
  keyboardHint(b, ROW.MESSAGE_BODY);
  lines(b, 8, COL.TEXT, prose(t('prose.message.explain'), loc, WIDTH.TEXT), {
    fg: 'cyan',
  });
  cost(b, 10, COSTS.MESSAGE);
  b.moveTo(12, COL.TEXT).print(
    verbatim(t('row.message.trace'), loc, WIDTH.TEXT),
    { fg: 'magenta' },
  );
  b.moveTo(13, COL.TEXT).print(
    verbatim(
      text({ id: 'row.message.traceLine', values: { name: m.playerName } }),
      loc,
      WIDTH.TEXT_MARGIN,
    ),
    { fg: 'magenta' },
  );
  hint(b, { id: 'footer.hint.formSend' });
  return b.build();
}

function correctionForm(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  const c = m.currentCase;
  if (!c) return unknownCase(b, { id: 'header.title.correctionForm' });
  header(b, t('header.title.correctionForm'), c.id);
  // Row CORRECTION_FIELD carries the InputField component, above the summary
  // of the dossier so the phone keyboard cannot cover it.
  b.moveTo(ROW.CORRECTION_FIELD - 1, COL.TEXT).print(
    verbatim(t('form.label.correction.reason'), loc, WIDTH.TEXT),
  );
  keyboardHint(b, ROW.CORRECTION_FIELD);
  caseSummary(b, c, 7);
  lines(
    b,
    12,
    COL.TEXT,
    prose(t('prose.correction.explain'), loc, WIDTH.TEXT),
    { fg: 'magenta' },
    15,
  );
  cost(b, 16, COSTS.CORRECTION);
  hint(b, { id: 'footer.hint.formSend' });
  return b.build();
}

function annulationForm(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  const c = m.currentCase;
  if (!c) return unknownCase(b, { id: 'header.title.annulationForm' });
  header(b, t('header.title.annulationForm'), c.id);
  caseSummary(b, c, 3);
  lines(
    b,
    9,
    COL.TEXT,
    prose(t('prose.annulation.confirm'), loc, WIDTH.TEXT),
    { fg: 'white' },
    11,
  );
  lines(
    b,
    12,
    COL.TEXT,
    prose(t('prose.annulation.trace'), loc, WIDTH.TEXT),
    { fg: 'magenta' },
    14,
  );
  cost(b, 15, COSTS.ANNULATION);
  hint(b, { id: 'footer.hint.formConfirm' });
  return b.build();
}

function interventionForm(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  const c = m.currentCase;
  if (!c) return unknownCase(b, { id: 'header.title.interventionForm' });
  header(b, t('header.title.interventionForm'), c.id);
  // Rows INTERVENTION_NAME and INTERVENTION_CODE carry the InputFields, at the
  // top of the page so the phone keyboard cannot cover either zone.
  b.moveTo(ROW.INTERVENTION_NAME - 1, COL.TEXT).print(
    verbatim(t('form.label.intervention.name'), loc, WIDTH.TEXT),
  );
  b.moveTo(ROW.INTERVENTION_CODE - 1, COL.TEXT).print(
    verbatim(t('form.label.intervention.place'), loc, WIDTH.TEXT),
  );
  keyboardHint(b, ROW.INTERVENTION_CODE);
  b.moveTo(9, COL.TEXT).print(
    verbatim(
      text({ id: 'row.summary.ref', values: { ref: c.id } }),
      loc,
      WIDTH.TEXT_MARGIN,
    ),
    { fg: 'yellow' },
  );
  lines(
    b,
    11,
    COL.TEXT,
    prose(t('prose.intervention.explain'), loc, WIDTH.TEXT),
    { fg: 'cyan' },
    14,
  );
  cost(b, 15, COSTS.INTERVENTION);
  lines(
    b,
    17,
    COL.TEXT,
    prose(t('prose.intervention.trace'), loc, WIDTH.TEXT),
    { fg: 'magenta' },
    18,
  );
  hint(b, { id: 'footer.hint.formTransmit' });
  return b.build();
}

function resolution(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  const r = m.resolution;
  if (!r) {
    header(b, t('header.title.resolutionNone'), '');
    b.moveTo(5, COL.TEXT).print(
      verbatim(t('row.resolution.none'), loc, WIDTH.TEXT),
    );
    hint(b, { id: 'footer.hint.resolutionNone' });
    return b.build();
  }
  header(
    b,
    r.briefing
      ? text({
          id: 'header.title.resolutionTutorial',
          values: { stage: r.briefing.stage },
        })
      : text({ id: 'header.title.resolution', values: { issue: r.issue } }),
    b.fold(minutes(m.units)),
  );
  b.moveTo(3, COL.TEXT).print(
    verbatim(t('row.resolution.intro'), loc, WIDTH.TEXT),
    { fg: 'cyan' },
  );
  r.changes.slice(0, RESOLUTION_CAPACITY).forEach((change, i) => {
    const row = 5 + i * 3;
    const moved = change.from !== change.to;
    b.moveTo(row, COL.TEXT).print(
      verbatim(
        `${column(change.caseId, RESOLUTION.REF, loc)}${column(
          statusLabel(change.from, 'resolution'),
          STATE_COLS,
          loc,
        )}${RESOLUTION.ARROW}${statusLabel(change.to, 'resolution')}`,
        loc,
        WIDTH.TEXT,
      ),
      { fg: moved ? 'yellow' : 'white' },
    );
    lines(
      b,
      row + 1,
      COL.TEXT + 1,
      prose(text(change.reason), loc, WIDTH.INDENTED).slice(0, 2),
      { fg: 'green' },
      20,
    );
  });
  if (r.playerNamed) {
    lines(
      b,
      21,
      COL.TEXT,
      prose(t('prose.resolution.named'), loc, WIDTH.TEXT),
      {
        fg: 'red',
        blink: true,
      },
    );
  } else if (r.briefing?.outcome === 'HANDOFF') {
    dispatchLine(
      b,
      21,
      COL.TEXT,
      t('badge.vallois'),
      t('prose.tutorial.handoff'),
      { badgeBg: 'green', bodyFg: 'green' },
    );
  } else if (r.briefing?.outcome === 'PASSED') {
    dispatchLine(
      b,
      21,
      COL.TEXT,
      t('badge.vallois'),
      t('prose.tutorial.passed'),
      { badgeBg: 'cyan', bodyFg: 'green' },
    );
  } else if (r.briefing?.outcome === 'RETRY') {
    dispatchLine(
      b,
      21,
      COL.TEXT,
      t('badge.vallois'),
      t('prose.tutorial.retry'),
      { badgeBg: 'yellow', bodyFg: 'yellow' },
    );
  } else {
    lines(
      b,
      21,
      COL.TEXT,
      prose(t('prose.resolution.notNamed'), loc, WIDTH.TEXT),
      { fg: 'green' },
    );
  }
  hint(
    b,
    r.briefing && r.briefing.outcome !== 'HANDOFF'
      ? { id: 'footer.hint.resolutionTutorial' }
      : { id: 'footer.hint.resolution' },
  );
  return b.build();
}

/**
 * The eight Minitel keys and what each does here.
 *
 * The key names are legends printed on a Minitel 1B keyboard, not words of
 * French, so they are the same in every language; only the gloss is
 * translated. The dots are drawn to a fixed column rather than typed into the
 * catalog, which is what keeps the legend aligned when the gloss changes.
 */
const GUIDE_KEYS: readonly { name: string; gloss: TextRef }[] = [
  { name: 'SOMMAIRE', gloss: { id: 'guide.key.sommaire' } },
  {
    name: 'GUIDE',
    gloss: { id: 'guide.key.guide', values: { cost: COSTS.GUIDE } },
  },
  { name: 'SUITE', gloss: { id: 'guide.key.suite' } },
  { name: 'RETOUR', gloss: { id: 'guide.key.retour' } },
  { name: 'REPETITION', gloss: { id: 'guide.key.repetition' } },
  { name: 'CORRECTION', gloss: { id: 'guide.key.correction' } },
  { name: 'ANNULATION', gloss: { id: 'guide.key.annulation' } },
  { name: 'ENVOI', gloss: { id: 'guide.key.envoi' } },
];

function guideKeyRows(): string[] {
  return GUIDE_KEYS.map(({ name, gloss }) => {
    const dots = '.'.repeat(Math.max(1, GUIDE_GLOSS_COL - 2 - name.length));
    return `${name} ${dots} ${text(gloss)}`;
  });
}

/**
 * The tariff table: two columns, so the first is padded rather than spaced.
 *
 * The width is the widest first cell plus a blank, floored at the 16
 * (`TARIFF_PAD_MIN`, src/ui/layout.ts) the
 * French table has always used. Hard-coding 16 was enough until
 * `CORRECTION 6 MIN` arrived and filled it exactly, leaving `CANCEL 1 MIN`
 * glued to it; a width derived from the cells cannot do that in any language.
 */
function tariffRows(): string[] {
  const loc = locale.value;
  const cell = (
    id:
      | 'guide.tariff.read'
      | 'guide.tariff.message'
      | 'guide.tariff.correction'
      | 'guide.tariff.annulation'
      | 'guide.tariff.intervention',
    units: number,
  ) => text({ id, values: { amount: minutes(units) } });

  const pairs: [string, string][] = [
    [
      cell('guide.tariff.read', COSTS.READ_CASE),
      cell('guide.tariff.message', COSTS.MESSAGE),
    ],
    [
      cell('guide.tariff.correction', COSTS.CORRECTION),
      cell('guide.tariff.annulation', COSTS.ANNULATION),
    ],
  ];
  const width = Math.max(
    TARIFF_PAD_MIN,
    ...pairs.map(([left]) => fold(left, loc).length + 1),
  );
  return [
    ...pairs.map(([left, right]) => `${column(left, width, loc)}${right}`),
    cell('guide.tariff.intervention', COSTS.INTERVENTION),
  ];
}

function guide(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  header(b, t('header.title.guide'), b.fold(minutes(m.units)));
  b.moveTo(3, COL.TEXT).print(verbatim(t('row.guide.keys'), loc, WIDTH.TEXT), {
    fg: 'cyan',
  });
  lines(b, 5, COL.TEXT, guideKeyRows());
  b.moveTo(14, COL.TEXT).print(
    verbatim(t('row.guide.tariffs'), loc, WIDTH.TEXT),
    { fg: 'cyan' },
  );
  lines(b, 15, COL.TEXT, tariffRows(), undefined, 17);
  lines(b, 19, COL.TEXT, prose(t('prose.guide.notice'), loc, WIDTH.TEXT), {
    fg: 'magenta',
  });
  hint(b, { id: 'footer.hint.guide' });
  return b.build();
}

/**
 * Draw the page named by `model.page`.
 *
 * The language is `locale.value`, read here and nowhere else in the page
 * functions: it is both the language the text comes out of the catalogs in and
 * the language whose upper-casing rules the fold uses, and those can never be
 * two different answers. Page text is the only thing folded — the page title
 * and the ARIA labels in `src/App.tsx` are written for a human and stay as the
 * catalog wrote them.
 */
export function buildPage(model: ScreenModel): Page {
  const b = new FoldingPageBuilder(locale.value);
  switch (model.page.id) {
    case 'SOMMAIRE':
      return sommaire(model, b);
    case 'BULLETIN':
      return bulletin(model, b);
    case 'CASE':
      return casePage(model, b);
    case 'LOG':
      return logPage(model, b);
    case 'MAILBOX':
      return mailbox(model, b);
    case 'INBOX_ITEM':
      return inboxItemPage(model, b);
    case 'SWEEPSTAKES':
      return sweepstakesPage(model, b);
    case 'KIOSQUE':
      return kiosquePage(model, b);
    case 'SERVICE_ANNU':
      return serviceAnnuPage(model, b);
    case 'SERVICE_TAXI':
      return worldServicePage('TAXI', model, b);
    case 'SERVICE_FLEURS':
      return worldServicePage('FLEURS', model, b);
    case 'SERVICE_STAGE':
      return worldServicePage('STAGE', model, b);
    case 'MESSAGE':
      return messageForm(model, b);
    case 'CORRECTION':
      return correctionForm(model, b);
    case 'ANNULATION':
      return annulationForm(model, b);
    case 'INTERVENTION':
      return interventionForm(model, b);
    case 'RESOLUTION':
      return resolution(model, b);
    case 'GUIDE':
      return guide(model, b);
  }
}

const INFO_KEY_ABBREV: Record<string, string> = {
  PageDown: 'PgDn',
  PageUp: 'PgUp',
  Backspace: 'Bksp',
};

const INFO_MINITEL_ID: Record<FunctionKeyName, MessageId> = {
  index: 'info.key.sommaire',
  guide: 'info.key.guide',
  next: 'info.key.suite',
  back: 'info.key.retour',
  repeat: 'info.key.repetition',
  correction: 'info.key.correction',
  cancel: 'info.key.annulation',
  send: 'info.key.envoi',
};

function infoKeyLabel(entry: ShortcutEntry): string {
  return entry.keys.map((k) => INFO_KEY_ABBREV[k] ?? k).join('/');
}

function infoDescription(entry: ShortcutEntry, skipReveal: boolean): string {
  if (entry.group === 'minitel' && entry.minitelKey) {
    return t(INFO_MINITEL_ID[entry.minitelKey]);
  }
  switch (entry.action) {
    case 'info':
      return t('info.action.info');
    case 'language':
      return `${t('control.language')}: ${t('control.language.name', {
        code: locale.value,
      })}`;
    case 'display':
      return `${t('control.display')}: ${t('control.display.value', {
        on: skipReveal ? 'yes' : 'no',
      })}`;
    default:
      return '';
  }
}

/**
 * Draw the `?` keyboard-shortcut page as a native 40x25 Videotex screen.
 *
 * Kept out of the game core's page stack so consulting shortcuts never
 * modifies game state, history, or unit balance.
 */
export function buildInfoPage(skipReveal: boolean): Page {
  const b = new FoldingPageBuilder(locale.value);
  const loc = b.locale;

  header(b, t('info.title'), '?');

  b.moveTo(3, COL.TEXT).print(
    verbatim(t('info.section.minitel'), loc, WIDTH.TEXT),
    { fg: 'cyan' },
  );
  const minitel = SHORTCUTS.filter((s) => s.group === 'minitel');
  minitel.forEach((entry, i) => {
    const row = 5 + i;
    b.moveTo(row, COL.TEXT).print(
      column(infoKeyLabel(entry), INFO_KEY_COLS, loc),
      { fg: 'yellow' },
    );
    b.moveTo(row, COL.TEXT + INFO_KEY_COLS).print(
      verbatim(infoDescription(entry, skipReveal), loc, WIDTH.INFO_DESC),
    );
  });

  b.moveTo(14, COL.TEXT).print(
    verbatim(t('info.section.terminal'), loc, WIDTH.TEXT),
    { fg: 'cyan' },
  );
  const terminal = SHORTCUTS.filter((s) => s.group === 'terminal');
  terminal.forEach((entry, i) => {
    const row = 16 + i;
    b.moveTo(row, COL.TEXT).print(
      column(infoKeyLabel(entry), INFO_KEY_COLS, loc),
      { fg: 'yellow' },
    );
    b.moveTo(row, COL.TEXT + INFO_KEY_COLS).print(
      verbatim(infoDescription(entry, skipReveal), loc, WIDTH.INFO_DESC),
    );
  });

  hint(b, { id: 'info.closeHint' });
  return b.build();
}
