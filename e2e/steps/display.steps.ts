/**
 * Step definitions: the speed the terminal draws its page at.
 *
 * Every other feature boots `?baud=off` (`pages/Terminal.ts`), because a
 * scenario that waits out a 1200-baud reveal is a slow scenario. These steps
 * exist for the one feature that must not: the reveal is a setting of the
 * terminal with a URL override, a stored preference and a keycap on the `?`
 * page, and none of that is exercised by a suite that turns it off before it
 * starts.
 *
 * Waiting is still Playwright's, as everywhere else in this stack. "The page
 * is drawing" and "the page has finished drawing" are assertions on rendered
 * state that retry until it holds — the kit marks the screen `vtx-revealing`
 * for exactly as long as it is painting — so there is no sleep here either,
 * only a longer bound on one of the waits because the thing being waited for
 * is deliberately slow.
 */
import { Given, Then, When } from '../fixtures';
import { asLocale } from './terminal.steps';

// --- Given: switching on at a speed ----------------------------------------

/**
 * No `?baud=` in the address bar at all: the reader who never touched it.
 *
 * The terminal then falls back to its stored setting and, failing that, to
 * the Minitel's own 1200 baud (`createDisplaySetting`, `src/ui/display.ts`),
 * which is what the service does for every reader who is not a test.
 */
Given('the terminal is switched on at its own speed', async ({ terminal }) => {
  await terminal.switchOn({ baud: null });
});

Given(
  'the terminal is switched on in {string} at its own speed',
  async ({ terminal }, lang: string) => {
    terminal.locale = asLocale(lang);
    await terminal.switchOn({ baud: null });
  },
);

/**
 * A literal `?baud=` value, for the scenarios about what the address bar
 * accepts. Quoted and passed through verbatim, so a scenario can ask for the
 * values a number would not express — `0`, or a word that is not a speed.
 */
Given(
  'the terminal is switched on at {string} baud',
  async ({ terminal }, value: string) => {
    await terminal.switchOn({ baud: value });
  },
);

// --- When / Then: what the screen is doing ---------------------------------

/**
 * Still drawing, and offering nothing yet.
 *
 * One claim and not two: the kit hides the interactive layer for the length
 * of the reveal, so "the page is drawing" and "row 24 is bare" are the cause
 * and the effect, and `Terminal.drawing()` reads both in one pass so they
 * cannot be read at two different moments.
 */
Then('the page is being drawn, and no key is offered', async ({ terminal }) => {
  await terminal.expectDrawing();
});

When('the page has finished drawing', async ({ terminal }) => {
  await terminal.expectDrawn();
});

Then('the page was complete at once', async ({ terminal }) => {
  await terminal.expectDrawnAtOnce();
});
