/**
 * Step definitions: which language the terminal speaks, and what the address
 * bar says about it.
 *
 * `src/i18n/locale.ts` reads its three inputs — `?lang=`, the stored setting,
 * the browser's preference — once, at module load. So the two `Given` steps
 * below do not write storage or redefine `navigator`; they install init
 * scripts through the page object, which run before the app's own scripts on
 * this navigation and on every later one in the scenario. A scenario can
 * therefore say what the browser knew *before* the terminal was switched on,
 * which is the only order in which the precedence rules are observable.
 */
import { expect } from '@playwright/test';

import { Given, Then } from '../fixtures';

// --- Given: what the browser knew before the boot --------------------------

Given('no language is stored', async ({ terminal }) => {
  await terminal.rememberLanguage(null);
});

Given('the stored language is {string}', async ({ terminal }, tag: string) => {
  await terminal.rememberLanguage(tag);
});

/**
 * The reader's own browser preference, as a comma-separated `Accept-Language`
 * list — `"de-DE,de"`, `"en-US,en"`, `"ja-JP,ja,ko"`.
 */
Given('the browser prefers {string}', async ({ terminal }, tags: string) => {
  const languages = tags
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);
  await terminal.preferLanguages(languages);
});

// --- Then: `<html lang>` ---------------------------------------------------

/**
 * What assistive technology picks its voice from. Asserted separately from
 * the on-screen catalog because they are two different promises, and the
 * second has silently fallen out of step with the first before.
 */
Then('the document language is {string}', async ({ terminal }, tag: string) => {
  await expect
    .poll(() => terminal.documentLanguage(), {
      message: `<html lang> should be ${tag}`,
    })
    .toBe(tag);
});

// --- Then: the address bar -------------------------------------------------

Then(
  'the address bar has no {string} parameter',
  async ({ terminal }, name: string) => {
    await expect
      .poll(async () => (await terminal.addressParams()).has(name), {
        message: `?${name}= should be gone from the address`,
      })
      .toBe(false);
  },
);

Then(
  'the address bar has {string} set to {string}',
  async ({ terminal }, name: string, value: string) => {
    await expect
      .poll(async () => (await terminal.addressParams()).get(name), {
        message: `?${name}= should still be ${value}`,
      })
      .toBe(value);
  },
);

/**
 * The bare address: no `?`, not even an empty one.
 *
 * Separate from "has no `lang` parameter" because it is a separate promise.
 * A link whose only parameter was the language should leave the reader on a
 * clean address once they have chosen for themselves, and a leftover `?` is
 * what a query rebuilt from an emptied parameter list looks like.
 */
Then('the address bar carries no query at all', async ({ terminal }) => {
  await expect
    .poll(() => terminal.addressQuery(), {
      message: 'the address should be left bare, with no query string at all',
    })
    .toBe('');
});
