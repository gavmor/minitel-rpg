/**
 * The service row has to hold three things in 40 columns, and the kit resolves
 * a shortage by letting the message run over the balance. These tests compose
 * every string src/ui/status.ts can build through the kit's own
 * `statusRegion` and read the resulting row back cell by cell, which is what
 * the player sees — no re-derivation of the kit's column arithmetic here.
 */
import { describe, expect, it } from 'vitest';
import { COLS, statusRegion } from 'videotex-ui';

import { minutes } from './format';
import {
  DONE,
  INERT,
  REFUSAL,
  SERVICE_NAME,
  charged,
  consulted,
  issueClosed,
  messageWidth,
  serviceRow,
} from './status';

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
const MESSAGES: string[] = [
  '',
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

describe('the service row', () => {
  it('shows the service name only while it has nothing to say', () => {
    expect(serviceRow('', 22).left).toBe(SERVICE_NAME);
    expect(render(serviceRow('', 22))).toContain(SERVICE_NAME);
    expect(serviceRow('DOSSIER CLOS', 22).left).toBe('');
  });

  it('never prints over the balance, whatever it is saying', () => {
    for (const message of MESSAGES) {
      for (const units of BALANCES) {
        const row = serviceRow(message, units);
        const drawn = render(row);
        const balance = minutes(units);

        // The balance survives intact, at the right-hand end of the row.
        expect(drawn.trimEnd().endsWith(balance)).toBe(true);
        // And the message is there in full, with a blank column before the
        // balance so the two do not touch.
        if (message) expect(drawn).toContain(` ${message} `);
      }
    }
  });

  it('leaves every message short enough that the clamp never fires', () => {
    // serviceRow() clamps as a backstop. If this fails, a message outgrew the
    // row and is being silently cut — shorten it rather than relaxing this.
    for (const message of MESSAGES) {
      for (const units of BALANCES) {
        expect(serviceRow(message, units).message).toBe(message);
      }
    }
  });

  it('clamps a message that would otherwise reach the balance', () => {
    const units = 100;
    const right = minutes(units);
    const tooLong = 'X'.repeat(COLS);
    const row = serviceRow(tooLong, units);

    expect(row.message).toHaveLength(messageWidth(right));
    expect(render(row).trimEnd().endsWith(right)).toBe(true);
  });
});
