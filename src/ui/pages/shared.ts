/**
 * Shared types, chrome helpers, and layout utilities for Videotex pages.
 */
import { COLS, LAST_ROW, type Page } from 'videotex-ui';

import type {
  AccessLogEntry,
  Capabilities,
  CaseActivity,
  CaseViewBlock,
  CaseViewPage,
  DirectoryEntry,
  Game,
  InboxItem,
  Message,
  PageRef,
  PrecogCase,
  ResolutionReport,
  ServiceMode,
} from '../../game';
import { locale, type TextRef, t, text } from '../../i18n';
import { type KeycapItem, keycapBar } from '../chrome';
import {
  column,
  type FoldingPageBuilder,
  minutes,
  prose,
  statusLabel,
  verbatim,
} from '../format';
import {
  COL,
  HEADER,
  MENU_LABEL_WIDTH,
  ROW,
  STATE_COLS,
  WIDTH,
} from '../layout';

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

/** Cases the bulletin has room for (6 rows of three lines each). */
export const BULLETIN_CAPACITY = 6;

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
  /** What the reader has already filed against the case in view this issue. */
  caseActivity: CaseActivity | null;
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
    caseActivity: game.currentCase.value
      ? game.caseActivity(game.currentCase.value.id)
      : null,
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
export function keyboardHint(
  b: FoldingPageBuilder,
  lastFieldRow: number,
): void {
  b.moveTo(lastFieldRow + 1, COL.TEXT).print(keyboardHintText(), {
    fg: 'cyan',
  });
}

/** A menu label: translated, folded, and cut to what the kit will show. */
export function menuLabel(ref: TextRef): string {
  return verbatim(text(ref), locale.value, MENU_LABEL_WIDTH);
}

// --- chrome ----------------------------------------------------------------

export function header(
  b: FoldingPageBuilder,
  title: string,
  right: string,
): void {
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

export function issueTag(m: ScreenModel): string {
  if (m.mode.kind === 'INBOX_CHECK') return t('header.tag.inbox');
  if (m.mode.kind === 'BRIEFING') {
    return text({ id: 'header.tag.tutorial', values: { stage: m.mode.stage } });
  }
  return `N.${m.issue}`;
}

export function keycapHint(
  b: FoldingPageBuilder,
  items: readonly KeycapItem[],
): void {
  b.moveTo(ROW.RULE, 0).print('-'.repeat(COLS), { fg: 'blue' });
  keycapBar(b, ROW.HINT, items);
}

export function hint(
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
export function lines(
  b: FoldingPageBuilder,
  top: number,
  col: number,
  textLines: readonly string[],
  attrs?: Parameters<FoldingPageBuilder['print']>[1],
  limit = LAST_ROW,
): number {
  let row = top;
  for (const line of textLines) {
    if (row > limit) break;
    const printable = verbatim(line, b.locale, COLS - col);
    if (printable.length > 0) b.moveTo(row, col).print(printable, attrs);
    row += 1;
  }
  return row;
}

/** `Coût : N mn`, the one line every form ends its explanation with. */
export function cost(b: FoldingPageBuilder, row: number, units: number): void {
  b.moveTo(row, COL.TEXT).print(
    verbatim(
      text({ id: 'row.form.cost', values: { amount: minutes(units) } }),
      b.locale,
      WIDTH.TEXT,
    ),
    { fg: 'yellow' },
  );
}

/**
 * Flatten the blocks of a case screen into rows.
 *
 * This is where the prose/verbatim distinction earns its keep: a `prose` block
 * is folded and re-wrapped to the width it has been given, a `verbatim` one is
 * folded and cut, and a `rule` is drawn to the width rather than carried in a
 * catalog as forty hyphens that a translator could shorten.
 */
export function blockRows(
  blocks: readonly CaseViewBlock[],
  width: number,
): string[] {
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

export function caseSummary(
  b: FoldingPageBuilder,
  c: PrecogCase,
  top: number,
): void {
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
export function unknownCase(b: FoldingPageBuilder, title: TextRef): Page {
  header(b, text(title), text({ id: 'header.tag.error' }));
  b.moveTo(5, COL.TEXT).print(
    verbatim(t('row.case.unknownRef'), b.locale, WIDTH.TEXT),
    { fg: 'red' },
  );
  hint(b, { id: 'footer.hint.unknownCase' });
  return b.build();
}
