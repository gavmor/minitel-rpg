/**
 * The service row has to hold three things in 40 columns, and the kit resolves
 * a shortage by letting the message run over the balance. These tests compose
 * every string src/ui/status.ts can build through the kit's own
 * `statusRegion` and read the resulting row back cell by cell, which is what
 * the player sees — no re-derivation of the kit's column arithmetic here.
 *
 * Every case runs in every shipped locale, because a translation is exactly
 * how a message outgrows its row: `CORRECTION DEPOSEE` is eighteen columns,
 * `REQUEST TRANSMITTED` is nineteen, and the row has no reflow to absorb it.
 */

import { COLS, statusRegion } from 'videotex-ui';
import { afterEach, describe, expect, it } from 'vitest';

import { DEFAULT_LOCALE, LOCALES, locale, type TextRef, text } from '../i18n';
import { fold, minutes } from './format';
import {
  channelForScreen,
  charged,
  consulted,
  DONE,
  INERT,
  issueClosed,
  messageWidth,
  REFUSAL,
  SERVICE_NAME,
  serviceRow,
} from './status';

afterEach(() => {
  locale.value = DEFAULT_LOCALE;
});

/** Row 0 as the kit draws it: 40 characters, transparent cells blank. */
function render(row: ReturnType<typeof serviceRow>): string {
  const region = statusRegion(row);
  const cells = region.cells[0] ?? [];
  expect(cells).toHaveLength(COLS);
  return cells.map((cell) => cell?.char ?? ' ').join('');
}

/** The longest dossier reference the seeded content uses. */
const CASE_ID = 'PC-4417';

/**
 * Every message the app can put on the row. Built from the same exports
 * src/App.tsx composes with, so a new message means a new entry here.
 */
const MESSAGES: (TextRef | null)[] = [
  null,
  ...Object.values(REFUSAL),
  ...Object.values(INERT),
  ...Object.values(DONE).map((done) => charged(done, 6)),
  charged(consulted(CASE_ID), 2),
  issueClosed(1, false),
  issueClosed(1, true),
  issueClosed(99, true),
];

/**
 * Balances the row has to live with. Units are granted 30 an issue and carry
 * over, so three digits are reachable; 0 and 1 are what a refusal shows.
 */
const BALANCES = [0, 1, 9, 10, 22, 99, 100, 999];

/** What the row will actually print for a message: translated, then folded. */
const printed = (message: TextRef | null) =>
  message ? fold(text(message)) : '';

describe('the service row', () => {
  it('shows the service name only while it has nothing to say', () => {
    expect(serviceRow(null, 22).left).toBe('3615 PRECOG');
    expect(render(serviceRow(null, 22))).toContain('3615 PRECOG');
    expect(serviceRow(REFUSAL.CASE_CLOSED, 22).left).toBe('');

    locale.value = 'en';
    expect(serviceRow(null, 22).left).toBe(fold(text(SERVICE_NAME)));
  });

  it('folds the message and the balance into the page voice', () => {
    // The row is drawn on the grid, so it speaks ASCII like everything else
    // there, however many accents the catalog brings.
    expect(printed(REFUSAL.UNITS)).toBe('UNITES INSUFFISANTES');
    expect(serviceRow(REFUSAL.UNITS, 22).message).toBe('UNITES INSUFFISANTES');
    // French groups with U+202F; the fold is what turns it back into a space.
    expect(serviceRow(null, 1234).right).toBe('1 234 MN');

    locale.value = 'en';
    expect(serviceRow(REFUSAL.UNITS, 22).message).toBe('NOT ENOUGH UNITS');
    expect(serviceRow(null, 1234).right).toBe('1,234 MIN');
  });

  it('re-letters a message it was handed earlier instead of freezing it', () => {
    // App.tsx stores the TextRef, not the sentence, so the row follows a
    // language switch that happens after the key was pressed.
    const said = charged(DONE.CORRECTION, 6);
    expect(serviceRow(said, 22).message).toBe('CORRECTION DEPOSEE  -6 MN');

    locale.value = 'en';
    expect(serviceRow(said, 22).message).toBe('CORRECTION FILED  -6 MIN');
  });

  for (const where of LOCALES) {
    it(`never prints over the balance in ${where}, whatever it says`, () => {
      locale.value = where;
      for (const message of MESSAGES) {
        for (const units of BALANCES) {
          const row = serviceRow(message, units);
          const drawn = render(row);
          const balance = fold(minutes(units));

          // The balance survives intact, at the right-hand end of the row.
          expect(drawn.trimEnd().endsWith(balance)).toBe(true);
          // And the message is there in full, with a blank column before the
          // balance so the two do not touch.
          const shown = printed(message);
          if (shown) expect(drawn).toContain(` ${shown} `);
        }
      }
    });

    it(`leaves every ${where} message short enough that the clamp never fires`, () => {
      // serviceRow() clamps as a backstop. If this fails, a message outgrew
      // the row and is being silently cut — shorten the translation rather
      // than relaxing this.
      locale.value = where;
      for (const message of MESSAGES) {
        for (const units of BALANCES) {
          expect(serviceRow(message, units).message).toBe(printed(message));
        }
      }
    });
  }

  it('reflects the active OS channel on row 0 instead of hardcoding 3615 PRECOG', () => {
    expect(
      serviceRow(null, 0, channelForScreen({ kind: 'INBOX_CHECK' }, 'SOMMAIRE'))
        .left,
    ).toBe('TERMINAL');
    expect(
      serviceRow(null, 20, channelForScreen({ kind: 'LIVE' }, 'KIOSQUE')).left,
    ).toBe('KIOSQUE');
    expect(
      serviceRow(null, 20, channelForScreen({ kind: 'LIVE' }, 'SERVICE_FLEURS'))
        .left,
    ).toBe('3615 FLEURS');
    expect(
      serviceRow(null, 20, channelForScreen({ kind: 'LIVE' }, 'BULLETIN')).left,
    ).toBe('3615 PRECOG');
  });

  it('clamps a message that would otherwise reach the balance', () => {
    const units = 100;
    const right = fold(minutes(units));
    // `ref` is the one placeholder that takes free text, so it is the one way
    // a message can be made too long without editing a catalog.
    const row = serviceRow(consulted('X'.repeat(COLS)), units);

    expect(row.message).toHaveLength(messageWidth(right));
    expect(render(row).trimEnd().endsWith(right)).toBe(true);
  });
});
