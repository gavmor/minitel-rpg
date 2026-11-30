import { COLS, pageToText, toColor } from 'videotex-ui';
import { describe, expect, it } from 'vitest';

import {
  checkboxRow,
  dispatchLine,
  framedBox,
  keycapBar,
  notePanel,
  pageDots,
} from './chrome';
import { FoldingPageBuilder } from './format';

describe('Videotex chrome primitives', () => {
  it('pageDots formats ASCII-safe pagination indicators', () => {
    expect(pageDots(0, 2)).toBe('[* .] 1/2');
    expect(pageDots(1, 2)).toBe('[. *] 2/2');
    expect(pageDots(0, 1)).toBe('[*] 1/1');
  });

  it('checkboxRow prints [ ] or [X] with folded label inside 40 cols', () => {
    const b = new FoldingPageBuilder('fr');
    checkboxRow(b, 3, 1, false, 'Pubs à effacer\u202f: 2');
    checkboxRow(b, 4, 1, true, 'Pubs effacées.');
    const lines = pageToText(b.build()).split('\n');
    expect(lines[3]).toContain('[ ] PUBS A EFFACER: 2');
    expect(lines[4]).toContain('[X] PUBS EFFACEES.');
  });

  it('keycapBar prints inverted-video keycaps without overflowing 40 cols', () => {
    const b = new FoldingPageBuilder('en');
    keycapBar(b, 24, [
      { key: 'SUITE', label: 'page', bg: 'cyan' },
      { key: 'ANNUL.', label: 'delete', bg: 'yellow' },
      { key: 'RETOUR', label: 'back', bg: 'white' },
    ]);
    const page = b.build();
    const row = pageToText(page).split('\n')[24] ?? '';
    expect(row.length).toBeLessThanOrEqual(COLS);
    expect(row).toContain('SUITE');
    expect(row).toContain('ANNUL.');
    // First keycap cell uses black-on-cyan inverted video
    expect(page.cells[24]?.[1]?.bg).toBe(toColor('cyan'));
    expect(page.cells[24]?.[1]?.fg).toBe(toColor('black'));
  });

  it('framedBox draws borders and optional banner fill', () => {
    const b = new FoldingPageBuilder('en');
    framedBox(b, 3, 0, COLS, 5, { borderFg: 'magenta', bannerBg: 'magenta' });
    const page = b.build();
    const lines = pageToText(page).split('\n');
    expect(lines[3]).toBe(`+${'-'.repeat(COLS - 2)}+`);
    expect(lines[7]).toBe(`+${'-'.repeat(COLS - 2)}+`);
    expect(page.cells[4]?.[1]?.bg).toBe(toColor('magenta'));
  });

  it('notePanel renders a titled dispatch box with wrapped interior copy', () => {
    const b = new FoldingPageBuilder('en');
    notePanel(
      b,
      18,
      5,
      'VALLOIS — DESK CHIEF',
      'Take the desk. Open the file, then request an intervention.',
    );
    const lines = pageToText(b.build()).split('\n');
    expect(lines[18]).toContain('VALLOIS - DESK CHIEF');
    expect(lines[19]).toContain('| TAKE THE DESK.');
    expect(lines[22]).toBe(`+${'-'.repeat(COLS - 2)}+`);
  });

  it('dispatchLine prints an inverted-video sender badge alongside prose', () => {
    const b = new FoldingPageBuilder('en');
    dispatchLine(b, 21, 1, 'VALLOIS', 'File closed. ENVOI to continue.');
    const page = b.build();
    const lines = pageToText(page).split('\n');
    expect(lines[21]).toContain('VALLOIS');
    expect(page.cells[21]?.[2]?.bg).toBe(toColor('yellow'));
    expect(page.cells[21]?.[2]?.fg).toBe(toColor('black'));
  });
});
