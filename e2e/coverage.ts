/**
 * Istanbul coverage collection for the Gherkin suite — the Playwright side.
 *
 * Switched on by `COVERAGE=1` (`pnpm run e2e:coverage`) and otherwise inert:
 * with the variable unset `withCoverage()` hands the context straight back,
 * so a normal `pnpm run e2e` pays nothing for this file existing.
 *
 * ## What is being counted
 *
 * The app under test was built with Istanbul counters compiled in — see the
 * coverage block at the top of `vite.config.ts`, which is also the one place
 * the include/exclude globs are declared. A page that has loaded that build
 * carries `window.__coverage__`: one entry per instrumented `src/**` module,
 * holding the statement, branch and function counters for it.
 *
 * ## Why a `beforeunload` listener and not just a read at the end
 *
 * `window.__coverage__` dies with the page. A scenario that reloads
 * (`When the subscriber reloads the terminal`) or walks a route that
 * navigates would otherwise report only whatever the *last* document
 * executed, and the counters for everything before it would be lost. So the
 * context gets an init script that flushes the object on `beforeunload` —
 * every document, including every one that is about to be replaced — and the
 * fixture flushes once more at the end for the document still on screen.
 *
 * Each flush is a separate JSON file in `.nyc_output/`; `nyc report` merges
 * them by addition, which is also how the `desktop` and `phone` projects and
 * the `fr` / `en` scenarios end up in a single report. The counters are keyed
 * by the original source path, so nothing is remapped on the way in.
 *
 * This is the collector from github.com/mxschmitt/playwright-test-coverage,
 * the reference setup for vite-plugin-istanbul under Playwright.
 */
import { randomBytes } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BrowserContext } from '@playwright/test';
import { acquireRunLock, assertNoRunInProgress } from '../coverage.lock';

/** The one switch. Set by `pnpm run e2e:coverage`, unset everywhere else. */
export const COVERAGE = process.env.COVERAGE === '1';

/** Where `nyc` looks for raw coverage by default. Git-ignored. */
export const NYC_OUTPUT = join(process.cwd(), '.nyc_output');

/** The page's side of the flush, typed without reaching for `any`. */
type CoverageWindow = Window & {
  __coverage__?: unknown;
  __collectIstanbulCoverage?: (json: string | undefined) => void;
};

/**
 * Playwright `globalSetup`: take the directory, then start from an empty
 * bucket.
 *
 * The emptying is what keeps a run that exercises fewer scenarios than the
 * last one from reporting the last one's counters, and it is also why two
 * measured runs cannot share a directory: the second one's wipe lands in the
 * middle of the first one's suite and the first one reports the remainder
 * without failing. `coverage.lock.ts` says the rest; here, the order is the
 * point — the claim is made *before* anything is deleted, so a refused run
 * costs the run that holds the directory nothing.
 *
 * A plain `pnpm run e2e` takes no lock (its only shared state is `dist/`, and
 * two of them collide loudly on `--strictPort` long before that matters) but
 * it still has to ask, because its uninstrumented `pnpm run build` would
 * replace the bundle a measured run is counting and take that run to zero.
 */
export default function emptyCoverageBucket(): void {
  if (!COVERAGE) {
    assertNoRunInProgress(process.cwd());
    return;
  }
  acquireRunLock(process.cwd(), {
    // The shell running `bddgen && playwright test && nyc report && ...`:
    // the one process that outlives this one and is still there when `nyc`
    // reads the bucket. `scripts/coverage-report.ts` drops it from the far
    // end of that same chain.
    owner: process.ppid,
    startedAt: Date.now(),
    port: process.env.E2E_PORT ?? null,
  });
  rmSync(NYC_OUTPUT, { recursive: true, force: true });
  mkdirSync(NYC_OUTPUT, { recursive: true });
}

/**
 * Wrap Playwright's `context` fixture so every document it loads reports its
 * counters. See `e2e/fixtures.ts`, the only caller.
 */
export async function withCoverage(
  context: BrowserContext,
  use: (context: BrowserContext) => Promise<void>,
): Promise<void> {
  if (!COVERAGE) {
    await use(context);
    return;
  }

  await context.exposeFunction(
    '__collectIstanbulCoverage',
    (json: string | undefined) => {
      if (!json) return;
      const name = `playwright_coverage_${randomBytes(16).toString('hex')}.json`;
      writeFileSync(join(NYC_OUTPUT, name), json);
    },
  );

  await context.addInitScript(() => {
    const w = window as CoverageWindow;
    window.addEventListener('beforeunload', () => {
      w.__collectIstanbulCoverage?.(JSON.stringify(w.__coverage__));
    });
  });

  await use(context);

  for (const page of context.pages()) {
    if (page.isClosed()) continue;
    await page.evaluate(() => {
      const w = window as CoverageWindow;
      w.__collectIstanbulCoverage?.(JSON.stringify(w.__coverage__));
    });
  }
}
