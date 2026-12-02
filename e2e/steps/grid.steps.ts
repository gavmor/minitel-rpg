/**
 * Step definitions: the grid itself, and the geometry a thumb needs.
 *
 * These are the assertions that are about the *shape* of what was drawn
 * rather than its wording, and they are the ones a translation breaks. Two
 * kinds:
 *
 *   - **The 40x25 contract.** Twenty-five rows, at most forty columns each,
 *     and nothing on them but characters a Minitel 1B teleprinter can draw.
 *     Read from the CRT's own DOM text (the kit's plain-text mirror), never
 *     from a pixel or a screenshot, so the check is viewport-independent and
 *     names the row and the column it failed on.
 *   - **The tap budget.** A zone is drawn one grid row high — about a quarter
 *     of what a thumb needs — and lives above the row a soft keyboard
 *     reaches. Both are measured off the rendered box.
 */
import { expect } from '@playwright/test';

import { Then } from '../fixtures';
import { FORM_FIELD_CEILING } from '../pages/Zone';

/**
 * Characters the Bureau's teleprinter can draw: printable ASCII, upper case
 * only. `fold()` (`src/ui/format.ts`) is what guarantees it, and a character
 * that is neither mapped nor an accent it can strip survives folding — which
 * is exactly the tofu box this assertion exists to catch.
 */
const TELEPRINTER = /^[ -~]*$/;
const LOWER_CASE = /[a-z]/;

Then(
  'the screen fits the {int} by {int} grid',
  async ({ terminal }, cols: number, rows: number) => {
    expect(
      [cols, rows],
      'the grid under test is the one the service draws on',
    ).toStrictEqual([40, 25]);

    await expect
      .poll(() => terminal.overflow(), {
        message: `every page row and every component must fit ${cols}x${rows}`,
      })
      .toStrictEqual([]);
  },
);

Then('every row is unaccented upper-case ASCII', async ({ terminal }) => {
  const grid = await terminal.grid();

  const offenders = grid
    .map((row, index) => ({ index, row }))
    .filter(({ row }) => !TELEPRINTER.test(row) || LOWER_CASE.test(row))
    .map(({ index, row }) => `row ${index}: ${JSON.stringify(row)}`);

  expect(
    offenders,
    'every row must be printable upper-case ASCII the teleprinter can draw',
  ).toStrictEqual([]);
});

// --- the tap budget --------------------------------------------------------

Then(
  'the {string} zone is drawn on row {int}',
  async ({ terminal }, label: string, row: number) => {
    await expect
      .poll(() => terminal.zone(label).drawnRow(), {
        message: `the "${label}" zone should be drawn on row ${row}`,
      })
      .toBe(row);
  },
);

/**
 * A zone below row 8 is a zone the reader types into blind: a phone keyboard
 * covers roughly the bottom half of a viewport that does not scroll.
 */
Then(
  'the {string} zone is at or above the form field ceiling',
  async ({ terminal }, label: string) => {
    await expect
      .poll(() => terminal.zone(label).drawnRow(), {
        message: `the "${label}" zone should be on row ${FORM_FIELD_CEILING} or above`,
      })
      .toBeLessThanOrEqual(FORM_FIELD_CEILING);
  },
);

Then(
  'the {string} zone has a tap target of at least {int} pixels',
  async ({ terminal }, label: string, pixels: number) => {
    await expect
      .poll(() => terminal.zone(label).tapHeight(), {
        message: `the "${label}" zone should be at least ${pixels}px tall to the thumb`,
      })
      .toBeGreaterThanOrEqual(pixels);
  },
);

/**
 * A terminal that scrolls is a terminal whose verb bar can be off screen.
 * The app is a fixed 40x25 frame sized to the viewport, so the document
 * should never have anywhere to scroll to, in either direction.
 */
Then('the terminal does not scroll', async ({ terminal }) => {
  await expect
    .poll(() => terminal.documentOverflow(), {
      message: 'the document should fit its viewport in both directions',
    })
    .toStrictEqual({ x: 0, y: 0 });
});
