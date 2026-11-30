/**
 * Reusable Videotex UI chrome primitives for 40x25 Minitel screens.
 *
 * Every helper operates on a `FoldingPageBuilder` so any screen in `pages.ts`
 * can compose inverted-video keycap badges, task checkboxes, pagination
 * indicators, and framed boxes without duplicating grid math.
 */
import { COLS, type ColorInput } from 'videotex-ui';

import { type FoldingPageBuilder, prose, verbatim } from './format';

export interface KeycapItem {
  /** Key legend printed in inverted video (e.g. "SUITE", "ANNULATION", "?"). */
  key: string;
  /** Short gloss printed next to the keycap (e.g. "page", "delete"). */
  label: string;
  /** Background colour of the inverted-video keycap pill. */
  bg?: ColorInput;
}

/**
 * Draw consistent Videotex dialer chrome around a `<Dialer />` field:
 * a cyan prompt label on `labelRow` and an inverted-video `[ENVOI]` keycap
 * signifier beside the 16-column input zone on `inputRow`.
 */
export function dialerChrome(
  b: FoldingPageBuilder,
  labelRow: number,
  inputRow: number,
  col: number,
  label: string,
  maxCols: number,
  fieldSize = 16,
): void {
  b.moveTo(labelRow, col).print(verbatim(label, b.locale, maxCols), {
    fg: 'cyan',
  });
  const badgeCol = col + fieldSize + 2;
  if (badgeCol + 7 <= COLS) {
    b.moveTo(inputRow, badgeCol).print(' ENVOI ', {
      fg: 'black',
      bg: 'cyan',
    });
  }
}

/**
 * Draw an inverted-video Minitel keycap bar on `row` (e.g. `[SUITE] page  [ANNUL] effacer`).
 *
 * Stops cleanly if an item would run past column 40 so nothing wraps or clips
 * across rows.
 */
export function keycapBar(
  b: FoldingPageBuilder,
  row: number,
  items: readonly KeycapItem[],
  startCol = 0,
): void {
  let col = startCol;
  for (const item of items) {
    const badge = ` ${verbatim(item.key, b.locale, COLS)} `;
    const gloss = item.label ? ` ${verbatim(item.label, b.locale, COLS)}` : '';
    const needed = badge.length + gloss.length;
    if (col + needed > COLS) break;
    b.moveTo(row, col).print(badge, {
      fg: 'black',
      bg: item.bg ?? 'cyan',
    });
    col += badge.length;
    if (gloss) {
      b.moveTo(row, col).print(gloss, { fg: 'white' });
      col += gloss.length;
    }
    col += 2;
  }
}

/**
 * Draw a checkbox task row (`[X] label` in green or `[ ] label` in yellow).
 */
export function checkboxRow(
  b: FoldingPageBuilder,
  row: number,
  col: number,
  checked: boolean,
  label: string,
  maxWidth = COLS - col,
): void {
  const box = checked ? '[X]' : '[ ]';
  b.moveTo(row, col).print(box, { fg: checked ? 'green' : 'yellow' });
  const textCol = col + box.length + 1;
  const avail = Math.max(0, maxWidth - box.length - 1);
  b.moveTo(row, textCol).print(verbatim(label, b.locale, avail), {
    fg: checked ? 'green' : 'white',
  });
}

/**
 * ASCII-safe pagination indicator for multi-page screens:
 * e.g. `[* .] 1/2`, `[. *] 2/2`.
 */
export function pageDots(index: number, total: number): string {
  const safeTotal = Math.max(1, total);
  const clamped = Math.min(Math.max(0, index), safeTotal - 1);
  const dots = Array.from({ length: safeTotal }, (_, i) =>
    i === clamped ? '*' : '.',
  ).join(' ');
  return `[${dots}] ${clamped + 1}/${safeTotal}`;
}

export interface FramedBoxOptions {
  borderFg?: ColorInput;
  bannerBg?: ColorInput;
}

/**
 * Draw a framed ASCII/Videotex box (`+---+`, `|...|`, `+---+`).
 * Optionally fills the first interior row (`top + 1`) as a coloured banner.
 */
export function framedBox(
  b: FoldingPageBuilder,
  top: number,
  left: number,
  width: number,
  height: number,
  opts: FramedBoxOptions = {},
): void {
  if (width < 2 || height < 2) return;
  const fg = opts.borderFg ?? 'blue';
  const inner = width - 2;
  const edge = `+${'-'.repeat(inner)}+`;
  b.moveTo(top, left).print(edge, { fg });
  for (let r = top + 1; r < top + height - 1; r += 1) {
    b.moveTo(r, left).print('|', { fg });
    b.moveTo(r, left + width - 1).print('|', { fg });
  }
  b.moveTo(top + height - 1, left).print(edge, { fg });
  if (opts.bannerBg && height >= 3) {
    b.fill(top + 1, left + 1, 1, inner, { bg: opts.bannerBg });
  }
}

export interface NotePanelOptions {
  borderFg?: ColorInput;
  titleFg?: ColorInput;
  bodyFg?: ColorInput;
}

/**
 * Draw a discrete, titled Videotex dispatch/memo box (`+-- TITLE ---+`,
 * wrapped body inside `| ... |`, `+--------+`).
 */
export function notePanel(
  b: FoldingPageBuilder,
  top: number,
  height: number,
  title: string,
  body: string,
  opts: NotePanelOptions = {},
): void {
  const borderFg = opts.borderFg ?? 'cyan';
  const titleFg = opts.titleFg ?? 'yellow';
  const bodyFg = opts.bodyFg ?? 'white';
  framedBox(b, top, 0, COLS, height, { borderFg });
  const foldedTitle = verbatim(title, b.locale, COLS - 6);
  if (foldedTitle) {
    b.moveTo(top, 2).print(` ${foldedTitle} `, { fg: titleFg });
  }
  const innerWidth = COLS - 4;
  const maxBodyRows = Math.max(0, height - 2);
  const wrapped = prose(body, b.locale, innerWidth).slice(0, maxBodyRows);
  wrapped.forEach((line, i) => {
    if (line.length > 0) {
      b.moveTo(top + 1 + i, 2).print(line, { fg: bodyFg });
    }
  });
}

/**
 * Draw a compact 1-2 row dispatch with an inverted-video sender badge
 * (e.g. `[ VALLOIS ] File closed. ENVOI to continue.`).
 */
export function dispatchLine(
  b: FoldingPageBuilder,
  row: number,
  col: number,
  sender: string,
  body: string,
  opts: { badgeBg?: ColorInput; bodyFg?: ColorInput; maxLines?: number } = {},
): void {
  const badge = ` ${verbatim(sender, b.locale, 12)} `;
  b.moveTo(row, col).print(badge, {
    fg: 'black',
    bg: opts.badgeBg ?? 'yellow',
  });
  const textCol = col + badge.length + 1;
  const avail = Math.max(1, COLS - textCol);
  const wrapped = prose(body, b.locale, avail).slice(0, opts.maxLines ?? 2);
  wrapped.forEach((line, i) => {
    if (line.length > 0) {
      b.moveTo(row + i, textCol).print(line, { fg: opts.bodyFg ?? 'white' });
    }
  });
}
