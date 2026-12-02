/**
 * The custom `test` the generated BDD specs run on, and the `Given / When /
 * Then` every step file imports.
 *
 * Two fixtures:
 *
 *   - `lang` is an **option** fixture (`{ option: true }`), so a Playwright
 *     project, a `test.use()` or a step can set it. It is the single place
 *     that says which catalog a scenario boots in, and the `Terminal` page
 *     object reads it when it builds the boot URL. A scenario that needs both
 *     languages uses a `Scenario Outline` over it rather than two near-copies
 *     of the same scenario.
 *
 *     It is `lang` and not `locale` because Playwright already has a built-in
 *     `locale` option — the *browser's* language. The two should agree, so
 *     the built-in is overridden below to follow `lang`: the service is then
 *     asked for a catalog by a browser that claims to prefer it, which is
 *     what a reader's machine actually looks like.
 *
 *   - `terminal` is the page object tree's root. Constructing it is free (it
 *     only builds locators), so every scenario gets one whether it switches
 *     the terminal on or not.
 *
 * `test` is exported because playwright-bdd's generated spec files import it;
 * v7+ detects which file to import it from by looking at the step
 * definitions, so step files must import `Given / When / Then` from here and
 * not from `playwright-bdd` directly.
 */
import { test as base, createBdd } from 'playwright-bdd';

import { withCoverage } from './coverage';
import { type Locale, Terminal } from './pages/Terminal';

/** The BCP 47 tag the browser announces for each catalog the service ships. */
export const BROWSER_LOCALE: Readonly<Record<Locale, string>> = {
  fr: 'fr-FR',
  en: 'en-GB',
};

export type TerminalOptions = {
  /** Catalog the terminal boots in. Override per scenario or per project. */
  lang: Locale;
};

export type TerminalFixtures = {
  terminal: Terminal;
};

export const test = base.extend<TerminalOptions & TerminalFixtures>({
  lang: ['fr' as Locale, { option: true }],

  // Only does anything under `pnpm run e2e:coverage` (`COVERAGE=1`), where it
  // flushes `window.__coverage__` to `.nyc_output/` for every document the
  // scenario loads. See `e2e/coverage.ts`.
  context: async ({ context }, use) => {
    await withCoverage(context, use);
  },

  // Keep the browser's own language in step with the catalog under test.
  locale: async ({ lang }, use) => {
    await use(BROWSER_LOCALE[lang]);
  },

  terminal: async ({ page, lang }, use) => {
    await use(new Terminal(page, lang));
  },
});

export const expect = test.expect;

export const { Given, When, Then, Before, After } = createBdd(test);
