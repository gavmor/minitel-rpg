/**
 * Reusable Videotex UI chrome primitives for 40x25 Minitel screens.
 *
 * Every helper operates on a `FoldingPageBuilder` so any screen in `pages.ts`
 * can compose inverted-video keycap badges, task checkboxes, pagination
 * indicators, and framed boxes without duplicating grid math.
 */
import { COLS, type ColorInput } from 'videotex-ui';

import { type FoldingPageBuilder, verbatim } from './format';

export interface KeycapItem {
  /** Key legend printed in inverted video (e.g. "SUITE", "ANNULATION", "?"). */
  key: string;
  /** Short gloss printed next to the keycap (e.g. "page", "delete"). */
  label: string;
  /** Background colour of the inverted-video keycap pill. */
  bg?: ColorInput;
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
