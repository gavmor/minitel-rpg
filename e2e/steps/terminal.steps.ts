/**
 * Step definitions for the terminal.
 *
 * Every step is a thin sentence over a page object; none of them reaches for
 * a selector, a `waitForTimeout` or `page.evaluate`. A step that needs a new
 * capability gets it added to the page object, not inlined here — that is
 * what keeps a second feature cheap to write.
 *
 * Waiting is Playwright's job throughout: each assertion in the page objects
 * is a web-first assertion that retries until the rendered text matches or
 * the test times out, so there is no sleep anywhere in this stack.
 */
import { expect } from '@playwright/test';

import { Given, Then, When } from '../fixtures';
import type { Legend } from '../pages/Keys';
import type { Locale, Mode } from '../pages/Terminal';

/** The catalogs `?lang=` accepts, as a scenario is allowed to spell them. */
const LOCALES: Record<string, Locale> = {
  fr: 'fr',
  en: 'en',
  french: 'fr',
  english: 'en',
  français: 'fr',
  anglais: 'en',
};

function asLocale(value: string): Locale {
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

// --- Given -----------------------------------------------------------------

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

// --- When ------------------------------------------------------------------

When('the subscriber presses {word}', async ({ terminal }, legend: string) => {
  await terminal.keys.press(legend as Legend);
});

When(
  'the subscriber presses {word} on the keyboard',
  async ({ terminal }, legend: string) => {
    await terminal.keys.pressOnKeyboard(legend as Legend);
  },
);

When('the subscriber chooses {string}', async ({ terminal }, label: string) => {
  await terminal.currentPage.choose(label);
});

When('the subscriber chooses entry {int}', async ({ terminal }, n: number) => {
  await terminal.currentPage.chooseNumber(n);
});

When(
  'the subscriber types {string} into the {string} zone',
  async ({ terminal }, value: string, label: string) => {
    await terminal.zone(label).type(value);
  },
);

// --- Then ------------------------------------------------------------------

Then('the screen shows {string}', async ({ terminal }, text: string) => {
  await terminal.expectText(text);
});

Then(
  'the screen does not show {string}',
  async ({ terminal }, text: string) => {
    await terminal.expectNoText(text);
  },
);

Then('the status row shows {string}', async ({ terminal }, text: string) => {
  await expect(terminal.serviceLine).toContainText(text);
});

Then('the terminal reports {string}', async ({ terminal }, text: string) => {
  await expect(terminal.statusMessage).toContainText(text);
});

Then('the {word} key is offered', async ({ terminal }, legend: string) => {
  await terminal.keys.expectOffered(legend as Legend);
});

Then(
  'the {string} zone is ready for input',
  async ({ terminal }, label: string) => {
    await terminal.zone(label).expectVisible();
  },
);
