/**
 * Step definitions: switching the terminal on, pressing its keys, choosing
 * from its menus, typing into its zones, and reading what it printed.
 *
 * Every step is a thin sentence over a page object; none of them reaches for
 * a selector, a `waitForTimeout` or a `page.evaluate`. A step that needs a
 * new capability gets it added to the page object, not inlined here — that is
 * what keeps a second feature cheap to write.
 *
 * Waiting is Playwright's job throughout: each assertion in the page objects
 * is a web-first assertion that retries until the rendered text matches or
 * the test times out, so there is no sleep anywhere in this stack.
 *
 * ## The two ways to name a thing
 *
 * A menu entry and an input zone can each be named twice over, and both are
 * deliberate:
 *
 *   - **by what the screen says** — `the subscriber chooses "BULLETIN DES
 *     PREVISIONS"`, `... into the "Destinataire" zone`. The scenario asserts
 *     the wording, which is what a single-language scenario should do.
 *   - **by what it is for** — `the subscriber chooses the BULLETIN entry`,
 *     `... into the SWEEPSTAKES_NAME zone`. The name is language-neutral and
 *     `pages/vocabulary.ts` translates it, so a `Scenario Outline` over both
 *     catalogs varies only the data under test.
 *
 * The second resolves to the first; neither duplicates the other's logic.
 */
import { expect } from '@playwright/test';

import { Given, Then, When } from '../fixtures';
import { asLegend } from '../pages/Keys';
import { asPageName, chooseEntry } from '../pages/routes';
import { GRID_ROW, type Locale, type Mode } from '../pages/Terminal';
import { minutesPattern, zoneLabel } from '../pages/vocabulary';

/** The catalogs `?lang=` accepts, as a scenario is allowed to spell them. */
const LOCALES: Record<string, Locale> = {
  fr: 'fr',
  en: 'en',
  french: 'fr',
  english: 'en',
  français: 'fr',
  anglais: 'en',
};

export function asLocale(value: string): Locale {
  const locale = LOCALES[value.trim().toLowerCase()];
  if (!locale) {
    throw new Error(
      `Unknown catalog "${value}". The service ships: ${Object.keys(LOCALES).join(', ')}`,
    );
  }
  return locale;
}

/** The layers `?mode=` opens on, as a scenario is allowed to spell them. */
const MODES: Record<string, Mode> = {
  inbox: 'inbox',
  'home terminal': 'inbox',
  briefing: 'briefing',
  live: 'live',
  service: 'live',
};

function asMode(value: string): Mode {
  const mode = MODES[value.trim().toLowerCase()];
  if (!mode) {
    throw new Error(
      `Unknown opening layer "${value}". Known: ${Object.keys(MODES).join(', ')}`,
    );
  }
  return mode;
}

// --- Given: switching on ---------------------------------------------------

Given('the terminal is switched on', async ({ terminal }) => {
  await terminal.switchOn();
});

Given(
  'the terminal is switched on in {string}',
  async ({ terminal }, lang: string) => {
    terminal.locale = asLocale(lang);
    await terminal.switchOn();
  },
);

Given(
  'the terminal is switched on at the {string}',
  async ({ terminal }, where: string) => {
    await terminal.switchOn({ mode: asMode(where) });
  },
);

Given(
  'the terminal is switched on in {string} at the {string}',
  async ({ terminal }, lang: string, where: string) => {
    terminal.locale = asLocale(lang);
    await terminal.switchOn({ mode: asMode(where) });
  },
);

/**
 * Switch on and walk to a page, the way a reader reaches it.
 *
 * The route is played rather than seeded — see `pages/routes.ts` — so the
 * balance, the page history and the access log are the ones a reader would
 * arrive with.
 */
Given(
  'the terminal is switched on in {string} showing the {string}',
  async ({ terminal }, lang: string, page: string) => {
    terminal.locale = asLocale(lang);
    await terminal.goTo(asPageName(page));
  },
);

Given(
  'the terminal is switched on showing the {string}',
  async ({ terminal }, page: string) => {
    await terminal.goTo(asPageName(page));
  },
);

/** A balance the session opens with, instead of the line's usual credit. */
Given(
  'the line starts with {int} minute(s)',
  async ({ terminal }, units: number) => {
    terminal.startingUnits = units;
  },
);

// --- When: switching on from a literal address -----------------------------

When(
  'the terminal is switched on with the query {string}',
  async ({ terminal }, query: string) => {
    await terminal.switchOnWithQuery(query);
  },
);

/**
 * Open an address and stop there, without waiting for a screen.
 *
 * Separate from the step above because a deep link the service refuses never
 * draws one: see `features/deep-link.feature`. Every `Then` that follows is a
 * retrying assertion, so a link that *is* honoured is waited for by the claim
 * about what it drew rather than by the step that opened it.
 */
When(
  'a reader follows the link {string}',
  async ({ terminal }, link: string) => {
    await terminal.followLink(link);
  },
);

When('the subscriber reloads the terminal', async ({ terminal }) => {
  await terminal.reload();
});

// --- When: the keys --------------------------------------------------------

/** The thumb's route: the transparent tap target over the row-24 keycap. */
When(
  'the subscriber presses {string}',
  async ({ terminal }, legend: string) => {
    await terminal.keys.press(asLegend(legend));
  },
);

/** The desk's route: the function key `src/ui/shortcuts.ts` binds the verb to. */
When(
  'the subscriber presses {string} on the keyboard',
  async ({ terminal }, legend: string) => {
    await terminal.keys.pressOnKeyboard(asLegend(legend));
  },
);

/**
 * The same key, held down rather than tapped.
 *
 * A press and a hold are two different things to a keyboard: the second and
 * every later `keydown` of a hold carries `event.repeat`, and the terminal
 * drops those (`ignore`, `src/ui/shortcuts.ts`). So a reader who rests a
 * thumb on SUITE for a moment turns one page, not however many their repeat
 * rate fitted into it.
 */
When(
  'the subscriber holds {string} on the keyboard',
  async ({ terminal }, legend: string) => {
    await terminal.keys.holdOnKeyboard(asLegend(legend));
  },
);

/**
 * A physical key by its own name (`Home`, `PageDown`, `g`, `l`, `?`).
 *
 * Separate from the verb above because these scenarios are about the
 * *binding*: the terminal promises `End` as well as `F3`, and `L` and `I`
 * are terminal settings with no Minitel verb behind them at all.
 */
When(
  'the subscriber presses the {string} key',
  async ({ terminal }, binding: string) => {
    await terminal.keys.pressBinding(binding);
  },
);

When(
  'the subscriber presses the {string} pill',
  async ({ terminal }, legend: string) => {
    await terminal.keys.pressPill(asLegend(legend));
  },
);

/**
 * Move the focus onto a row-24 keycap, the way the Tab key does.
 *
 * Its own sentence rather than part of a press, because the scenarios that
 * use it are about what happens *next*: a keycap is a real button, so the
 * keyboard's Enter and Space already activate it, and the Minitel bindings on
 * `window` must not fire the same verb a second time.
 */
When(
  'the subscriber moves the focus to the {string} key',
  async ({ terminal }, legend: string) => {
    await terminal.keys.focus(asLegend(legend));
  },
);

// --- When: the menus -------------------------------------------------------

When('the subscriber chooses {string}', async ({ terminal }, label: string) => {
  await terminal.currentPage.choose(label);
});

When(
  'the subscriber chooses the {entry} entry',
  async ({ terminal }, key: string) => {
    await chooseEntry(terminal, key);
  },
);

When('the subscriber chooses entry {int}', async ({ terminal }, n: number) => {
  await terminal.currentPage.chooseNumber(n);
});

// --- When: the zones -------------------------------------------------------

When(
  'the subscriber types {string} into the {string} zone',
  async ({ terminal }, value: string, label: string) => {
    await terminal.zone(label).type(value);
  },
);

When(
  'the subscriber types {string} into the {zone} zone',
  async ({ terminal }, value: string, key: string) => {
    await terminal.zone(zoneLabel(key, terminal.locale)).type(value);
  },
);

/**
 * Send the form from inside the zone, with the keyboard's own return key.
 *
 * The route every form page promises on a phone: the on-screen ENVOI is
 * behind the soft keyboard, so the zones carry `enterKeyHint="send"` and the
 * kit lets Enter through to the function keys while a zone has the focus.
 */
When(
  'the subscriber sends {string} from the {zone} zone',
  async ({ terminal }, value: string, key: string) => {
    await terminal.zone(zoneLabel(key, terminal.locale)).send(value);
  },
);

When(
  'the subscriber taps the {string} zone',
  async ({ terminal }, label: string) => {
    await terminal.zone(label).focus();
  },
);

/**
 * Begin typing on an input method and stop before accepting the candidate.
 *
 * The zone shows the word, but it is not committed yet, and the key that
 * commits it is Enter — so the scenario that follows this step presses Enter
 * meaning *that word*, not ENVOI. See `pages/Zone.ts`.
 */
When(
  'the subscriber composes {string} in the {zone} zone',
  async ({ terminal }, value: string, key: string) => {
    await terminal.zone(zoneLabel(key, terminal.locale)).compose(value);
  },
);

/** Type a Teletel code into whichever dialer is on screen, then send it. */
When('the subscriber dials {string}', async ({ terminal }, code: string) => {
  await terminal.zone(zoneLabel('SERVICE_CODE', terminal.locale)).type(code);
  await terminal.keys.press('ENVOI');
});

// --- Then: what the page printed -------------------------------------------

/**
 * The terminal never came up, and said why.
 *
 * The negative half of the deep-link contract: `createGame()` refuses a seed
 * it cannot honour, nothing catches it, and the reader is left with a dark
 * screen. Asserted on the thrown reason as well as the missing screen so the
 * scenario is about `?entry=` / `?case=` and not about any other way a page
 * can fail to render. See `Terminal.bootErrors`.
 */
Then(
  'the terminal refuses to come up, reporting {string}',
  async ({ terminal }, reason: string) => {
    await terminal.expectRefused(reason);
  },
);

Then('the screen shows {string}', async ({ terminal }, text: string) => {
  await terminal.expectText(text);
});

Then(
  'the screen does not show {string}',
  async ({ terminal }, text: string) => {
    await terminal.expectNoText(text);
  },
);

/** Row 1, the blue header: the page's own title. */
Then('the page header reads {string}', async ({ terminal }, text: string) => {
  await terminal.expectRowText(GRID_ROW.HEADER, text);
});

/** Row 24: what the page says its keys do. */
Then(
  'the footer hint mentions {string}',
  async ({ terminal }, text: string) => {
    await terminal.expectRowText(GRID_ROW.HINT, text);
  },
);

Then(
  'the footer hint does not mention {string}',
  async ({ terminal }, text: string) => {
    await terminal.expectNoRowText(GRID_ROW.HINT, text);
  },
);

/**
 * Row 0 whole: the channel or the message on the left, the balance on the
 * right. The service row drops its own name for as long as it has something
 * to say (`serviceRow`, `src/ui/status.ts`), so both live on this row and a
 * scenario that says "the status row" means the row.
 */
Then('the status row shows {string}', async ({ terminal }, text: string) => {
  await terminal.expectRowText(GRID_ROW.STATUS, text);
});

/** The transient message alone — the kit's `role="status"` live region. */
Then('the terminal reports {string}', async ({ terminal }, text: string) => {
  await expect(terminal.statusMessage).toContainText(text);
});

/**
 * What is left on the line.
 *
 * Matched as a pattern rather than a string because the service writes it in
 * its own language — `30 MN` in French, `30 MIN` in English — and a scenario
 * that asserts the number should not have to carry both spellings.
 */
Then('the balance is {int} minute(s)', async ({ terminal }, units: number) => {
  await expect
    .poll(() => terminal.rowText(GRID_ROW.STATUS), {
      message: `the line should have ${units} minutes left`,
    })
    .toMatch(minutesPattern(units));
});

// --- Then: the keys and zones a page offers --------------------------------

Then('the {string} key is offered', async ({ terminal }, legend: string) => {
  await terminal.keys.expectOffered(asLegend(legend));
});

/**
 * A verb the page withholds.
 *
 * The phone's reading of "this key does nothing here": a thumb has only the
 * keycaps on row 24, so a verb with no keycap is a verb that cannot be
 * pressed at all. Asserted as *absent from the DOM* rather than invisible,
 * because `KeycapBar` renders nothing for a verb a page does not offer.
 */
Then(
  'the {string} key is not offered',
  async ({ terminal }, legend: string) => {
    await terminal.keys.expectNotOffered(asLegend(legend));
  },
);

Then('the {string} pill is offered', async ({ terminal }, legend: string) => {
  await terminal.keys.expectPillOffered(asLegend(legend));
});

Then(
  'the {string} zone is ready for input',
  async ({ terminal }, label: string) => {
    await terminal.zone(label).expectVisible();
  },
);

Then(
  'the {string} zone holds the focus',
  async ({ terminal }, label: string) => {
    await terminal.zone(label).expectFocused();
  },
);
